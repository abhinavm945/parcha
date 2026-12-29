"use client";

import { useEffect, useState } from "react";
import type { ClinicalEncounter } from "@/lib/ai/extraction-schema";

interface PrintableParchaProps {
  patientId: string;
  patientLabel: string;
  encounter: ClinicalEncounter;
  isApproved: boolean;
}

export function PrintableParcha({
  patientId,
  patientLabel,
  encounter,
  isApproved,
}: PrintableParchaProps) {
  const [today, setToday] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      setToday(
        new Date().toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      );
    });
  }, []);

  return (
    <div className="print-only hidden bg-white p-6 text-slate-950">
      {/* Clinic Letterhead */}
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            PARCHA OPD — GENERAL MEDICINE CLINIC
          </h1>
          <p className="text-xs text-slate-600">
            Synthetic Clinical Documentation Prototype • Verified Prescription
          </p>
        </div>
        <div className="text-right text-xs">
          <div className="font-semibold">Date: {today}</div>
          <div>Encounter: #{patientId}</div>
          <div className="text-slate-600">{patientLabel}</div>
        </div>
      </div>

      {/* Clinical Summary */}
      <div className="mt-4 grid grid-cols-2 gap-4 border-b border-slate-300 pb-3 text-xs">
        <div>
          <span className="font-bold uppercase text-slate-700">
            Chief Complaints:
          </span>
          <p className="mt-1">
            {encounter.chiefComplaints.length > 0
              ? encounter.chiefComplaints
                  .map((c) => `${c.label}${c.value ? ` (${c.value})` : ""}`)
                  .join(", ")
              : "—"}
          </p>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-700">
            Vitals &amp; Allergies:
          </span>
          <p className="mt-1">
            {encounter.vitals.length > 0
              ? encounter.vitals.map((v) => `${v.label}: ${v.value}`).join(" | ")
              : "Vitals: —"}
            {encounter.allergies.length > 0 &&
              ` • ALLERGY: ${encounter.allergies
                .map((a) => `${a.substance}${a.reaction ? ` (${a.reaction})` : ""}`)
                .join(", ")}`}
          </p>
        </div>
      </div>

      {/* Rx Table */}
      <div className="mt-4">
        <div className="mb-2 text-base font-bold">℞ Prescription</div>
        {encounter.newPrescriptions.length === 0 ? (
          <p className="text-xs text-slate-600">No new medications prescribed.</p>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-400 text-left">
                <th className="py-1.5 pr-2">#</th>
                <th className="py-1.5 pr-2">Medicine &amp; Salt</th>
                <th className="py-1.5 pr-2">Dose</th>
                <th className="py-1.5 pr-2">Schedule (M-A-N)</th>
                <th className="py-1.5 pr-2">Food</th>
                <th className="py-1.5">Duration</th>
              </tr>
            </thead>
            <tbody>
              {encounter.newPrescriptions.map((med, idx) => (
                <tr key={med.id} className="border-b border-slate-200">
                  <td className="py-2 pr-2 align-top">{idx + 1}</td>
                  <td className="py-2 pr-2 align-top">
                    <div className="font-semibold">
                      {med.brand || med.ingredients.join(" + ")}{" "}
                      {med.strength ? `(${med.strength})` : ""}
                    </div>
                    {med.brand && med.ingredients.length > 0 && (
                      <div className="text-[10px] text-slate-600">
                        {med.ingredients.join(" + ")}
                      </div>
                    )}
                  </td>
                  <td className="py-2 pr-2 align-top">
                    {med.dosage ?? "—"} ({med.frequency ?? "—"})
                  </td>
                  <td className="py-2 pr-2 align-top">
                    {med.morning !== null ||
                    med.afternoon !== null ||
                    med.night !== null
                      ? `${med.morning ?? 0} - ${med.afternoon ?? 0} - ${med.night ?? 0}`
                      : "—"}
                  </td>
                  <td className="py-2 pr-2 align-top">{med.foodTiming ?? "—"}</td>
                  <td className="py-2 align-top">{med.duration ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Investigations & Follow-up */}
      <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
        <div>
          <span className="font-bold uppercase text-slate-700">
            Investigations:
          </span>
          <p className="mt-1">
            {encounter.investigations.length > 0
              ? encounter.investigations.map((i) => i.label).join(", ")
              : "None ordered"}
          </p>
        </div>
        <div>
          <span className="font-bold uppercase text-slate-700">Follow-up:</span>
          <p className="mt-1">
            {encounter.followUp.length > 0
              ? encounter.followUp
                  .map((f) => (f.value ? `${f.label}: ${f.value}` : f.label))
                  .join("; ")
              : "As advised"}
          </p>
        </div>
      </div>

      {/* Footer Signature */}
      <div className="mt-12 flex items-end justify-between border-t border-slate-300 pt-3 text-[10px] text-slate-600">
        <div>
          Synthetic-data demonstration only. Generated by Parcha OPD Prototype.
        </div>
        <div className="text-right">
          <div className="font-semibold text-slate-900">
            {isApproved ? "DIGITALLY APPROVED BY DOCTOR" : "DRAFT — NOT APPROVED"}
          </div>
          <div>Signature / Reg. No.</div>
        </div>
      </div>
    </div>
  );
}
