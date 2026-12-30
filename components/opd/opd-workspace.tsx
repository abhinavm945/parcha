"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO_CASES, type DemoCase } from "@/data/demo-cases";
import type {
  ClinicalEncounter,
  ClinicProtocol,
  InputMode,
  Speaker,
  TranscriptSegment,
} from "@/lib/ai/extraction-schema";
import { enforceMedicationFirewall, evaluateSafety } from "@/lib/safety";
import { createId } from "@/lib/utils/formatting";
import { AudioRecorder } from "./audio-recorder";
import { DemoCases } from "./demo-cases";
import { PatientHeader } from "./patient-header";
import { TranscriptViewer } from "./transcript-viewer";
import { PrescriptionEditor } from "@/components/prescription/prescription-editor";
import { PrintableParcha } from "@/components/prescription/printable-parcha";
import { PatientInstructions } from "@/components/patient/patient-instructions";
import { ProtocolManager } from "@/components/protocols/protocol-manager";
import {
  FileText,
  History,
  Loader2,
  Mic,
  NotebookPen,
  Sparkles,
  AlertCircle,
} from "lucide-react";

const EMPTY_ENCOUNTER: ClinicalEncounter = {
  chiefComplaints: [],
  symptoms: [],
  vitals: [],
  allergies: [],
  previousMedications: [],
  newPrescriptions: [],
  mentionedMedications: [],
  investigations: [],
  followUp: [],
  warningInstructions: [],
};

const PROTOCOLS_STORAGE_KEY = "parcha_clinic_protocols_v1";

const STARTER_PROTOCOLS: ClinicProtocol[] = [
  {
    id: "proto-viral-fever",
    name: "My Viral Fever Protocol",
    description: "Generic symptomatic fever template (requires doctor review)",
    medications: [
      {
        id: "tpl-dolo",
        brand: "Dolo 650",
        ingredients: ["Paracetamol"],
        strength: "650 mg",
        dosage: "1 tab",
        route: "Oral",
        frequency: "SOS (max TDS)",
        duration: "3 days",
        morning: 1,
        afternoon: 0,
        night: 1,
        foodTiming: "PC",
        classification: "new_doctor_order",
        evidenceQuote: null,
        speaker: "doctor",
        missingFields: [],
        doctorConfirmed: false,
      },
    ],
    defaultInvestigations: ["CBC"],
    followUpTemplate: "Review after 3 days if fever persists",
    updatedAt: "2026-12-29",
  },
  {
    id: "proto-routine-followup",
    name: "My Routine OPD Follow-up",
    description: "Standard chronic care review checklist",
    medications: [],
    defaultInvestigations: ["HbA1c", "Fasting Blood Sugar"],
    followUpTemplate: "Follow up in 2 weeks with lab reports",
    updatedAt: "2026-12-29",
  },
];

export function OpdWorkspace() {
  const [patientId, setPatientId] = useState("SYN-001");
  const [patientLabel, setPatientLabel] = useState("Synthetic OPD Encounter");
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [previousVisitSummary, setPreviousVisitSummary] = useState<string | null>(
    null
  );

  const [inputMode, setInputMode] = useState<InputMode>("paste");
  const [transcript, setTranscript] = useState("");
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);

  const [encounter, setEncounter] = useState<ClinicalEncounter>(EMPTY_ENCOUNTER);
  const [resolvedAlertCodes, setResolvedAlertCodes] = useState<string[]>([]);
  const [isApproved, setIsApproved] = useState(false);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractionMeta, setExtractionMeta] = useState<{
    model: string;
    rejectedCount: number;
  } | null>(null);

  const [rightTab, setRightTab] = useState<"parcha" | "patient" | "protocols">(
    "parcha"
  );
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(
    null
  );
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);

  const [protocols, setProtocols] = useState<ClinicProtocol[]>(STARTER_PROTOCOLS);
  const extractAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROTOCOLS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ClinicProtocol[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          queueMicrotask(() => setProtocols(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function persistProtocols(next: ClinicProtocol[]) {
    setProtocols(next);
    try {
      localStorage.setItem(PROTOCOLS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  // Deterministic safety engine runs live on every state change
  const firewalledEncounter = useMemo(
    () => enforceMedicationFirewall(encounter),
    [encounter]
  );

  const safety = useMemo(
    () => evaluateSafety(firewalledEncounter, resolvedAlertCodes),
    [firewalledEncounter, resolvedAlertCodes]
  );

  async function runExtraction(opts: {
    text: string;
    segs: TranscriptSegment[];
    mode: InputMode;
    demoCaseId?: string;
  }) {
    if (!opts.text.trim()) return;

    // Abort any previous in-flight extraction and clear stale Rx immediately
    extractAbortRef.current?.abort();
    const controller = new AbortController();
    extractAbortRef.current = controller;
    const seq = ++requestSeqRef.current;

    setEncounter(EMPTY_ENCOUNTER);
    setResolvedAlertCodes([]);
    setIsApproved(false);
    setExtractionMeta(null);
    setExtractError(null);
    setExtracting(true);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          transcript: opts.text,
          segments: opts.segs,
          inputMode: opts.mode,
          demoCaseId: opts.demoCaseId,
          resolvedAlertCodes: [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Clinical extraction failed.");
      }

      if (seq !== requestSeqRef.current) return;

      setEncounter(data.encounter);
      setResolvedAlertCodes([]);
      setExtractionMeta({
        model: data.model ?? "unknown",
        rejectedCount: data.evidenceRejectedCount ?? 0,
      });

      const encCheck = data.encounter as ClinicalEncounter;
      const totalExtracted =
        encCheck.chiefComplaints.length +
        encCheck.symptoms.length +
        encCheck.vitals.length +
        encCheck.allergies.length +
        encCheck.previousMedications.length +
        encCheck.newPrescriptions.length +
        encCheck.investigations.length +
        encCheck.followUp.length;

      if (totalExtracted === 0 && opts.mode !== "demo") {
        setExtractError(
          "No clinical information found in this input. Please enter a valid OPD consultation or shorthand note."
        );
      }

      // Propagate proposed speaker attribution from extracted facts onto transcript segments
      const enc = data.encounter as ClinicalEncounter;
      const speakerBySegment = new Map<string, Speaker>();
      const allFacts = [
        ...enc.chiefComplaints,
        ...enc.symptoms,
        ...enc.vitals,
        ...enc.investigations,
        ...enc.followUp,
      ];
      for (const f of allFacts) {
        if (f.segmentId && f.speaker && f.speaker !== "unknown") {
          speakerBySegment.set(f.segmentId, f.speaker);
        }
      }
      for (const m of [...enc.previousMedications, ...enc.newPrescriptions]) {
        if (m.segmentId && m.speaker && m.speaker !== "unknown") {
          speakerBySegment.set(m.segmentId, m.speaker);
        }
      }
      if (speakerBySegment.size > 0) {
        setSegments((prev) =>
          prev.map((seg) => ({
            ...seg,
            speaker:
              seg.speaker && seg.speaker !== "unknown"
                ? seg.speaker
                : speakerBySegment.get(seg.id) ?? seg.speaker ?? "unknown",
          }))
        );
      }

      setRightTab("parcha");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (seq !== requestSeqRef.current) return;

      // Offline/transient fallback for built-in demo scenarios so stale Rx never persists
      const localDemo = opts.demoCaseId
        ? DEMO_CASES.find((d) => d.id === opts.demoCaseId)
        : undefined;
      if (localDemo) {
        setEncounter(enforceMedicationFirewall(localDemo.fallbackEncounter));
        setExtractionMeta({
          model: "synthetic-demo-local",
          rejectedCount: 0,
        });
        setRightTab("parcha");
        return;
      }

      setExtractError(
        err instanceof Error ? err.message : "Failed to extract clinical draft."
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setExtracting(false);
      }
    }
  }

  function handleSelectDemoCase(demo: DemoCase) {
    setActiveCaseId(demo.id);
    setPatientId(demo.patientId);
    setPatientLabel(demo.patientLabel);
    setPreviousVisitSummary(demo.previousVisitSummary ?? null);
    setTranscript(demo.transcript);
    setSegments(demo.segments);
    setInputMode("paste");
    setHighlightedSegmentId(null);
    setHighlightedQuote(null);
    void runExtraction({
      text: demo.transcript,
      segs: demo.segments,
      mode: "demo",
      demoCaseId: demo.id,
    });
  }

  function handleReset() {
    setActiveCaseId(null);
    setPatientId(`SYN-${Math.floor(100 + Math.random() * 900)}`);
    setPatientLabel("Synthetic OPD Encounter");
    setPreviousVisitSummary(null);
    setTranscript("");
    setSegments([]);
    setEncounter(EMPTY_ENCOUNTER);
    setResolvedAlertCodes([]);
    setIsApproved(false);
    setExtractError(null);
    setExtractionMeta(null);
    setHighlightedSegmentId(null);
    setHighlightedQuote(null);
    setRightTab("parcha");
  }

  function handleUpdateEncounter(updated: ClinicalEncounter) {
    setEncounter(updated);
    setIsApproved(false);
  }

  function handleToggleResolveAlert(code: string) {
    setResolvedAlertCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
    setIsApproved(false);
  }

  function handleHighlightEvidence(
    segmentId: string | null | undefined,
    quote: string | null
  ) {
    setHighlightedSegmentId(segmentId ?? null);
    setHighlightedQuote(quote);
    if (segmentId) {
      const el = document.getElementById(`transcript-${segmentId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function handleUpdateSegmentSpeaker(segmentId: string, speaker: Speaker) {
    setSegments((prev) =>
      prev.map((s) => (s.id === segmentId ? { ...s, speaker } : s))
    );
  }

  function handleSaveProtocol(name: string) {
    const nextProtocol: ClinicProtocol = {
      id: createId("proto"),
      name,
      description: `${firewalledEncounter.newPrescriptions.length} medication(s) • Saved from OPD draft`,
      medications: firewalledEncounter.newPrescriptions.map((m) => ({
        ...m,
        evidenceQuote: null,
        segmentId: null,
        doctorConfirmed: false,
      })),
      defaultInvestigations: firewalledEncounter.investigations.map((i) => i.label),
      followUpTemplate:
        firewalledEncounter.followUp[0]?.value?.toString() ??
        firewalledEncounter.followUp[0]?.label ??
        null,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    persistProtocols([nextProtocol, ...protocols]);
    setRightTab("protocols");
  }

  function handleApplyProtocol(protocol: ClinicProtocol) {
    const clonedMeds = protocol.medications.map((m) => ({
      ...m,
      id: createId("rx"),
      classification: "new_doctor_order" as const,
      evidenceQuote: null,
      segmentId: null,
      doctorConfirmed: false,
    }));

    const clonedInvs = protocol.defaultInvestigations.map((label) => ({
      id: createId("inv"),
      label,
      value: "Ordered",
      evidenceQuote: null,
      sourceStatus: "explicit" as const,
      speaker: "doctor" as const,
      negated: false,
      familyHistory: false,
    }));

    const nextFollowUp = protocol.followUpTemplate
      ? [
          ...firewalledEncounter.followUp,
          {
            id: createId("fu"),
            label: "Follow-up",
            value: protocol.followUpTemplate,
            evidenceQuote: null,
            sourceStatus: "explicit" as const,
            speaker: "doctor" as const,
            negated: false,
            familyHistory: false,
          },
        ]
      : firewalledEncounter.followUp;

    handleUpdateEncounter({
      ...firewalledEncounter,
      newPrescriptions: [...firewalledEncounter.newPrescriptions, ...clonedMeds],
      investigations: [...firewalledEncounter.investigations, ...clonedInvs],
      followUp: nextFollowUp,
    });
    setRightTab("parcha");
  }

  return (
    <>
      <PatientHeader
        patientId={patientId}
        patientLabel={patientLabel}
        isApproved={isApproved}
        onReset={handleReset}
      />

      <main className="no-print mx-auto w-full max-w-[1440px] flex-1 px-3 py-3 sm:px-6 sm:py-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          {/* LEFT PANEL — Capture & Transcript */}
          <section className="space-y-4 lg:col-span-5">
            <DemoCases
              activeCaseId={activeCaseId}
              onSelectCase={handleSelectDemoCase}
            />

            {previousVisitSummary && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200/80 bg-sky-50/75 p-3.5 text-xs text-sky-950 shadow-xs backdrop-blur-md">
                <History className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <div>
                  <span className="font-bold">Previous Synthetic Visit: </span>
                  {previousVisitSummary}
                </div>
              </div>
            )}

            {/* Input Mode Tabs */}
            <div className="glass-panel rounded-2xl p-3.5">
              <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-900/5 p-1 text-[11px] backdrop-blur-sm sm:text-xs">
                <button
                  type="button"
                  onClick={() => setInputMode("mic")}
                  className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 font-semibold transition sm:gap-1.5 ${
                    inputMode === "mic"
                      ? "bg-white/95 text-teal-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Mic className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Live Mic</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("paste")}
                  className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 font-semibold transition sm:gap-1.5 ${
                    inputMode === "paste"
                      ? "bg-white/95 text-teal-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Paste</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("shorthand")}
                  className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 font-semibold transition sm:gap-1.5 ${
                    inputMode === "shorthand"
                      ? "bg-white/95 text-teal-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <NotebookPen className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Shorthand</span>
                </button>
              </div>

              {inputMode === "mic" ? (
                <AudioRecorder
                  onTranscriptReady={({ transcript: t, segments: segs }) => {
                    setTranscript(t);
                    setSegments(segs);
                    setActiveCaseId(null);
                    setPreviousVisitSummary(null);
                    setPatientId(`MIC-${Math.floor(100 + Math.random() * 900)}`);
                    setPatientLabel("Live Mic OPD Encounter");
                    void runExtraction({
                      text: t,
                      segs,
                      mode: "mic",
                    });
                  }}
                  onFallbackToPaste={() => setInputMode("paste")}
                />
              ) : (
                <div className="space-y-2.5">
                  <textarea
                    rows={4}
                    value={transcript}
                    onChange={(e) => {
                      setTranscript(e.target.value);
                      setIsApproved(false);
                      setExtractError(null);
                      setEncounter(EMPTY_ENCOUNTER);
                      setResolvedAlertCodes([]);
                      setExtractionMeta(null);
                      if (activeCaseId) {
                        setActiveCaseId(null);
                        setPreviousVisitSummary(null);
                        setSegments([]);
                        setPatientId("CUSTOM-OPD");
                        setPatientLabel("Custom OPD Encounter");
                      }
                    }}
                    placeholder={
                      inputMode === "shorthand"
                        ? "Doctor shorthand e.g.: 101F 3d, dry cough. Rx: Azithral 500 OD x5d PC, Dolo 650 SOS"
                        : "Paste Hindi / Hinglish / English OPD consultation transcript..."
                    }
                    className="glass-input w-full rounded-xl p-3 text-xs leading-relaxed text-slate-900 focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      {inputMode === "shorthand"
                        ? "Shorthand mode active"
                        : "Hinglish / Hindi / English supported"}
                    </span>
                    <button
                      type="button"
                      disabled={!transcript.trim() || extracting}
                      onClick={() =>
                        void runExtraction({
                          text: transcript,
                          segs: segments,
                          mode: inputMode,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-700 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-teal-700/20 transition hover:brightness-105 disabled:opacity-50"
                    >
                      {extracting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {extracting ? "Extracting..." : "Generate Parcha"}
                    </button>
                  </div>
                </div>
              )}

              {extractError && (
                <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span>{extractError}</span>
                </div>
              )}

              {extractionMeta && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>
                    Engine: <strong className="text-slate-700">{extractionMeta.model}</strong>
                  </span>
                  {extractionMeta.rejectedCount > 0 && (
                    <span className="font-medium text-amber-700">
                      {extractionMeta.rejectedCount} unsupported fact(s) rejected
                    </span>
                  )}
                </div>
              )}
            </div>

            <TranscriptViewer
              transcript={transcript}
              segments={segments}
              highlightedSegmentId={highlightedSegmentId}
              highlightedQuote={highlightedQuote}
              onUpdateSegmentSpeaker={handleUpdateSegmentSpeaker}
            />
          </section>

          {/* RIGHT PANEL — Prescription Editor, Patient Slip & Protocols */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="glass-panel grid w-full grid-cols-3 gap-1 rounded-2xl p-1 text-[11px] sm:inline-flex sm:w-auto sm:text-xs">
                <button
                  type="button"
                  onClick={() => setRightTab("parcha")}
                  className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-center font-semibold transition sm:px-3.5 ${
                    rightTab === "parcha"
                      ? "bg-white/95 text-teal-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Doctor Rx
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("patient")}
                  className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-center font-semibold transition sm:px-3.5 ${
                    rightTab === "patient"
                      ? "bg-white/95 text-teal-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Patient Slip
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("protocols")}
                  className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-center font-semibold transition sm:px-3.5 ${
                    rightTab === "protocols"
                      ? "bg-white/95 text-teal-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Protocols ({protocols.length})
                </button>
              </div>
            </div>

            {rightTab === "parcha" && (
              <PrescriptionEditor
                encounter={firewalledEncounter}
                safety={safety}
                isApproved={isApproved}
                onUpdateEncounter={handleUpdateEncounter}
                onToggleResolveAlert={handleToggleResolveAlert}
                onHighlightEvidence={handleHighlightEvidence}
                onApprove={() => setIsApproved(true)}
                onOpenPatientSlip={() => setRightTab("patient")}
                onSaveProtocol={handleSaveProtocol}
              />
            )}

            {rightTab === "patient" && (
              <PatientInstructions
                encounter={firewalledEncounter}
                isApproved={isApproved}
              />
            )}

            {rightTab === "protocols" && (
              <ProtocolManager
                protocols={protocols}
                onApplyProtocol={handleApplyProtocol}
                onDeleteProtocol={(id) =>
                  persistProtocols(protocols.filter((p) => p.id !== id))
                }
              />
            )}
          </section>
        </div>
      </main>

      <PrintableParcha
        patientId={patientId}
        patientLabel={patientLabel}
        encounter={firewalledEncounter}
        isApproved={isApproved}
      />
    </>
  );
}
