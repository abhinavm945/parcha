"use client";

import { useState } from "react";
import type {
  ClinicalEncounter,
  MedicationOrder,
  SafetyResult,
} from "@/lib/ai/extraction-schema";
import { createId } from "@/lib/utils/formatting";
import { MedicationRow } from "./medication-row";
import { SafetyAlerts } from "./safety-alerts";
import {
  CheckCircle2,
  FlaskConical,
  Pill,
  Plus,
  Printer,
  Quote,
  ShieldAlert,
  BookmarkPlus,
} from "lucide-react";

interface PrescriptionEditorProps {
  encounter: ClinicalEncounter;
  safety: SafetyResult;
  isApproved: boolean;
  onUpdateEncounter: (updated: ClinicalEncounter) => void;
  onToggleResolveAlert: (code: string) => void;
  onHighlightEvidence: (segmentId: string | null | undefined, quote: string | null) => void;
  onApprove: () => void;
  onOpenPatientSlip: () => void;
  onSaveProtocol: (name: string) => void;
}

export function PrescriptionEditor({
  encounter,
  safety,
  isApproved,
  onUpdateEncounter,
  onToggleResolveAlert,
  onHighlightEvidence,
  onApprove,
  onOpenPatientSlip,
  onSaveProtocol,
}: PrescriptionEditorProps) {
  const [newInv, setNewInv] = useState("");
  const [newFollowUp, setNewFollowUp] = useState("");
  const [newWarning, setNewWarning] = useState("");
  const [protocolPromptOpen, setProtocolPromptOpen] = useState(false);
  const [protocolName, setProtocolName] = useState("");

  function updateMedication(updated: MedicationOrder) {
    onUpdateEncounter({
      ...encounter,
      newPrescriptions: encounter.newPrescriptions.map((m) =>
        m.id === updated.id ? updated : m
      ),
    });
  }

  function removeMedication(id: string) {
    onUpdateEncounter({
      ...encounter,
      newPrescriptions: encounter.newPrescriptions.filter((m) => m.id !== id),
    });
  }

  function addBlankMedication() {
    const blank: MedicationOrder = {
      id: createId("rx"),
      brand: null,
      ingredients: [],
      strength: null,
      dosage: null,
      route: "Oral",
      frequency: null,
      duration: null,
      morning: null,
      afternoon: null,
      night: null,
      foodTiming: null,
      classification: "new_doctor_order",
      evidenceQuote: null,
      speaker: "doctor",
      missingFields: ["Medicine identity", "Strength", "Dosage", "Frequency", "Duration"],
      doctorConfirmed: false,
    };
    onUpdateEncounter({
      ...encounter,
      newPrescriptions: [...encounter.newPrescriptions, blank],
    });
  }

  function addInvestigation() {
    if (!newInv.trim()) return;
    onUpdateEncounter({
      ...encounter,
      investigations: [
        ...encounter.investigations,
        {
          id: createId("inv"),
          label: newInv.trim(),
          value: "Ordered",
          evidenceQuote: null,
          sourceStatus: "explicit",
          speaker: "doctor",
          negated: false,
          familyHistory: false,
        },
      ],
    });
    setNewInv("");
  }

  function addFollowUp() {
    if (!newFollowUp.trim()) return;
    onUpdateEncounter({
      ...encounter,
      followUp: [
        ...encounter.followUp,
        {
          id: createId("fu"),
          label: "Follow-up",
          value: newFollowUp.trim(),
          evidenceQuote: null,
          sourceStatus: "explicit",
          speaker: "doctor",
          negated: false,
          familyHistory: false,
        },
      ],
    });
    setNewFollowUp("");
  }

  function addWarning(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const existing = encounter.warningInstructions ?? [];
    if (existing.includes(trimmed)) return;
    onUpdateEncounter({
      ...encounter,
      warningInstructions: [...existing, trimmed],
    });
    setNewWarning("");
  }

  const blockerMedIds = new Set(
    safety.blockers.filter((b) => !b.resolved).flatMap((b) => b.affectedMedicationIds)
  );

  return (
    <div className="space-y-4">
      <SafetyAlerts
        safety={safety}
        onToggleResolveAlert={onToggleResolveAlert}
      />

      {/* Clinical Context Summary */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* Complaints & Symptoms */}
        <div className="glass-panel rounded-2xl p-3.5">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Chief Complaints &amp; Symptoms
          </h3>
          {encounter.chiefComplaints.length === 0 &&
          encounter.symptoms.length === 0 ? (
            <p className="text-xs text-slate-400">No complaints captured yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {[...encounter.chiefComplaints, ...encounter.symptoms].map((fact) => (
                <li
                  key={fact.id}
                  className="flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-slate-800">
                      {fact.label}
                      {fact.value ? `: ${fact.value}` : ""}
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] capitalize text-slate-500">
                        {fact.speaker}
                      </span>
                      {fact.negated && (
                        <span className="rounded bg-rose-50 px-1 py-0.5 text-[10px] font-semibold text-rose-700">
                          Negated
                        </span>
                      )}
                      {fact.familyHistory && (
                        <span className="rounded bg-violet-50 px-1 py-0.5 text-[10px] font-semibold text-violet-700">
                          Family History
                        </span>
                      )}
                    </div>
                  </div>
                  {fact.evidenceQuote && (
                    <button
                      type="button"
                      onClick={() =>
                        onHighlightEvidence(fact.segmentId, fact.evidenceQuote)
                      }
                      title={fact.evidenceQuote}
                      className="shrink-0 rounded border border-slate-200 p-1 text-slate-400 hover:text-teal-700"
                    >
                      <Quote className="h-3 w-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Vitals & Allergies */}
        <div className="glass-panel rounded-2xl p-3.5">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Vitals &amp; Reported Allergies
          </h3>
          <div className="space-y-2">
            {encounter.vitals.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {encounter.vitals.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      onHighlightEvidence(v.segmentId, v.evidenceQuote)
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-1 text-xs font-medium text-sky-900 ring-1 ring-sky-200 hover:bg-sky-100"
                  >
                    <span>
                      {v.label}: <strong>{v.value}</strong>
                    </span>
                    <span className="text-[10px] opacity-70">({v.speaker})</span>
                  </button>
                ))}
              </div>
            )}

            {encounter.allergies.length > 0 ? (
              <div className="space-y-1">
                {encounter.allergies.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-md bg-rose-50 px-2.5 py-1.5 text-xs text-rose-900 ring-1 ring-rose-200"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                      Allergy: {a.substance}
                      {a.reaction ? ` (${a.reaction})` : ""}
                    </span>
                    {a.evidenceQuote && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlightEvidence(a.segmentId, a.evidenceQuote)
                        }
                        className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
                      >
                        <Quote className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              encounter.vitals.length === 0 && (
                <p className="text-xs text-slate-400">
                  No vitals or allergies reported.
                </p>
              )
            )}
          </div>
        </div>
      </div>

      {/* Prior / Self-Medication Firewall */}
      {encounter.previousMedications.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-slate-100/65 p-3.5 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Prior / Self-Medication (Firewall — Not a New Rx)
            </span>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
              Reported History Only
            </span>
          </div>
          <div className="space-y-1.5">
            {encounter.previousMedications.map((med) => (
              <div
                key={med.id}
                className="glass-card flex items-center justify-between rounded-xl px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-800">
                    {med.brand || med.ingredients.join(" + ")}
                  </span>
                  {med.ingredients.length > 0 && (
                    <span className="ml-2 text-slate-500">
                      ({med.ingredients.join(" + ")})
                    </span>
                  )}
                  {med.notes && (
                    <span className="ml-2 text-amber-700">• {med.notes}</span>
                  )}
                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] capitalize text-slate-500">
                    {med.speaker}
                  </span>
                </div>
                {med.evidenceQuote && (
                  <button
                    type="button"
                    onClick={() =>
                      onHighlightEvidence(med.segmentId, med.evidenceQuote)
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
                  >
                    <Quote className="h-3 w-3 text-teal-700" />
                    Evidence
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Prescription Editor */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pill className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">
              New Doctor Prescription (Rx)
            </h3>
          </div>
          <button
            type="button"
            onClick={addBlankMedication}
            className="inline-flex items-center gap-1 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-800 backdrop-blur-sm transition hover:bg-teal-500/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Medicine
          </button>
        </div>

        {encounter.newPrescriptions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
            No new prescriptions ordered in this encounter. Click &ldquo;Add Medicine&rdquo; or apply a Clinic Protocol.
          </div>
        ) : (
          <div className="space-y-2.5">
            {encounter.newPrescriptions.map((med) => (
              <MedicationRow
                key={med.id}
                order={med}
                hasBlocker={blockerMedIds.has(med.id)}
                onChange={updateMedication}
                onRemove={removeMedication}
                onHighlightEvidence={onHighlightEvidence}
              />
            ))}
          </div>
        )}
      </div>

      {/* Investigations & Follow-up */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="glass-panel rounded-2xl p-3.5">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <FlaskConical className="h-3.5 w-3.5 text-teal-700" />
            Investigations
          </h3>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {encounter.investigations.map((inv) => (
              <span
                key={inv.id}
                className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-1 text-xs font-medium text-teal-900 ring-1 ring-teal-200"
              >
                {inv.label}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEncounter({
                      ...encounter,
                      investigations: encounter.investigations.filter(
                        (i) => i.id !== inv.id
                      ),
                    })
                  }
                  className="ml-1 text-teal-600 hover:text-rose-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newInv}
              onChange={(e) => setNewInv(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addInvestigation()}
              placeholder="Add test (e.g. CBC, HbA1c)"
              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={addInvestigation}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              Add
            </button>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-3.5">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Follow-up &amp; Advice
          </h3>
          <div className="mb-2 space-y-1">
            {encounter.followUp.map((fu) => (
              <div
                key={fu.id}
                className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-xs text-slate-800"
              >
                <span>{fu.value ? `${fu.label}: ${fu.value}` : fu.label}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEncounter({
                      ...encounter,
                      followUp: encounter.followUp.filter((f) => f.id !== fu.id),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newFollowUp}
              onChange={(e) => setNewFollowUp(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addFollowUp()}
              placeholder="e.g. Review after 5 days with reports"
              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={addFollowUp}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Patient Red-Flag / Warning Instructions */}
      <div className="glass-panel rounded-2xl p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Patient Red-Flag / Warning Instructions
          </h3>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() =>
                addWarning(
                  "Agar 3 din mein bukhar na utre ya saans phoolne lage toh turant wapas aayein"
                )
              }
              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100"
            >
              + Fever / Breathing Red Flag
            </button>
            <button
              type="button"
              onClick={() =>
                addWarning("Chakkar, rash, ya tez pet dard ho toh dawai rok kar dikhayein")
              }
              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100"
            >
              + Reaction Red Flag
            </button>
          </div>
        </div>
        {(encounter.warningInstructions ?? []).length > 0 && (
          <div className="mb-2 space-y-1">
            {(encounter.warningInstructions ?? []).map((w, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded bg-amber-50/70 px-2 py-1 text-xs text-amber-950"
              >
                <span>{w}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEncounter({
                      ...encounter,
                      warningInstructions: (
                        encounter.warningInstructions ?? []
                      ).filter((_, i) => i !== idx),
                    })
                  }
                  className="text-amber-700 hover:text-rose-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newWarning}
            onChange={(e) => setNewWarning(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addWarning(newWarning)}
            placeholder="Add doctor-authored warning sign for Patient Slip..."
            className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => addWarning(newWarning)}
            className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Add
          </button>
        </div>
      </div>

      {/* Explicit Doctor Approval & Actions Footer */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            {isApproved ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Parcha approved by doctor. Patient slip &amp; print ready.
              </span>
            ) : safety.canApprove ? (
              <span className="text-slate-700">
                Safety checks clear. Review and click <strong>Approve &amp; Sign Parcha</strong>.
              </span>
            ) : safety.blockers.some((b) => !b.resolved) ? (
              <span className="font-medium text-rose-700">
                Approval locked: resolve allergy blocker(s) before approving.
              </span>
            ) : safety.missingFields.length > 0 ? (
              <span className="font-medium text-amber-800">
                Approval locked: complete missing medication fields first.
              </span>
            ) : (
              <span className="text-slate-500">
                Add at least one complaint, prescription, investigation, or follow-up to approve.
              </span>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {encounter.newPrescriptions.length > 0 && (
              <button
                type="button"
                onClick={() => setProtocolPromptOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-teal-700" />
                Save Protocol
              </button>
            )}

            {isApproved && (
              <>
                <button
                  type="button"
                  onClick={onOpenPatientSlip}
                  className="rounded-lg border border-teal-700 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                >
                  View Patient Slip
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print A4/A5
                </button>
              </>
            )}

            <button
              type="button"
              disabled={!safety.canApprove}
              onClick={onApprove}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-600/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none sm:w-auto"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isApproved ? "Re-Approve Parcha" : "Approve & Sign Parcha"}
            </button>
          </div>
        </div>

        {protocolPromptOpen && (
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
            <input
              type="text"
              value={protocolName}
              onChange={(e) => setProtocolName(e.target.value)}
              placeholder="Protocol name (e.g. My Viral Fever Protocol)"
              className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!protocolName.trim()) return;
                onSaveProtocol(protocolName.trim());
                setProtocolName("");
                setProtocolPromptOpen(false);
              }}
              className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Save to Browser
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
