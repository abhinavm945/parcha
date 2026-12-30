"use client";

import { useState } from "react";
import type { ClinicalEncounter } from "@/lib/ai/extraction-schema";
import {
  renderPatientSlip,
  type PatientLanguage,
} from "@/lib/patient/instruction-renderer";
import { Check, Copy, Languages, Lock, Printer } from "lucide-react";

interface PatientInstructionsProps {
  encounter: ClinicalEncounter;
  isApproved: boolean;
}

export function PatientInstructions({
  encounter,
  isApproved,
}: PatientInstructionsProps) {
  const [language, setLanguage] = useState<PatientLanguage>("en");
  const [copied, setCopied] = useState(false);

  const slip = renderPatientSlip(encounter, language);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(slip.whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  }

  return (
    <div className="space-y-4">
      {!isApproved && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>Draft Preview Only:</strong> Approve &amp; sign the prescription on the Doctor Parcha tab before handing or sending this slip to a patient.
          </span>
        </div>
      )}

      <div className="glass-panel rounded-2xl p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">
              {language === "hi"
                ? "रोगी निर्देश पर्ची (Patient Slip)"
                : "Patient Instructions Slip"}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] sm:text-xs">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  language === "en"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                English / Hinglish
              </button>
              <button
                type="button"
                onClick={() => setLanguage("hi")}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  language === "hi"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                हिन्दी (Hindi)
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!isApproved}
              title={
                isApproved
                  ? "Copy patient instructions for WhatsApp"
                  : "Approve & Sign Parcha first before copying"
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied!" : isApproved ? "Copy for WhatsApp" : "Approve to Copy"}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={!isApproved}
              title={
                isApproved ? "Print A4/A5 Parcha" : "Approve & Sign Parcha to print"
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>

        {slip.medications.length === 0 ? (
          <p className="text-xs text-slate-500">
            {language === "hi"
              ? "कोई नई दवाई नहीं लिखी गई है।"
              : "No new medicines prescribed in this consultation."}
          </p>
        ) : (
          <div className="space-y-3">
            {slip.medications.map((med, idx) => (
              <div
                key={med.id}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {idx + 1}. {med.medicineName}
                  </span>
                  {med.saltSubtitle && (
                    <span className="text-[11px] text-slate-500">
                      ({med.saltSubtitle})
                    </span>
                  )}
                </div>
                <div className="mt-1.5 grid grid-cols-1 gap-1 text-xs text-slate-700 sm:grid-cols-3">
                  <div>• {med.scheduleLine}</div>
                  <div>• {med.foodLine}</div>
                  <div>• {med.durationLine}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {slip.investigations.length > 0 && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
            <h4 className="mb-1 text-xs font-bold uppercase text-slate-600">
              {language === "hi" ? "सुझाई गई जांच (Tests)" : "Ordered Investigations"}
            </h4>
            <ul className="list-inside list-disc text-xs text-slate-800">
              {slip.investigations.map((inv, i) => (
                <li key={i}>{inv}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/50 p-3 text-xs text-teal-950">
          <strong>{language === "hi" ? "फॉलो-अप:" : "Follow-up:"}</strong>{" "}
          {slip.followUpText}
        </div>
      </div>
    </div>
  );
}
