"use client";

import type { SafetyResult } from "@/lib/ai/extraction-schema";
import { AlertOctagon, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";

interface SafetyAlertsProps {
  safety: SafetyResult;
  onToggleResolveAlert: (code: string) => void;
}

export function SafetyAlerts({ safety, onToggleResolveAlert }: SafetyAlertsProps) {
  const hasBlockers = safety.blockers.length > 0;
  const hasWarnings = safety.warnings.length > 0;
  const hasMissing = safety.missingFields.length > 0;

  if (!safety.canApprove && !hasBlockers && !hasWarnings && !hasMissing) {
    return (
      <div className="glass-card flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400" />
        <span>
          Empty encounter — select a Demo Scenario, paste a transcript, or record audio to begin.
        </span>
      </div>
    );
  }

  if (!hasBlockers && !hasWarnings && !hasMissing) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/75 px-4 py-2.5 text-xs text-emerald-900 shadow-xs backdrop-blur-md">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          All deterministic safety checks passed. Ready for doctor verification and approval.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {safety.blockers.map((blocker) => (
        <div
          key={blocker.code}
          className={`rounded-2xl border p-3.5 text-xs shadow-sm backdrop-blur-md transition ${
            blocker.resolved
              ? "border-emerald-200/80 bg-emerald-50/75 text-emerald-900"
              : "border-rose-300/90 bg-rose-50/85 text-rose-950 shadow-rose-500/10"
          }`}
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <div className="flex items-start gap-2.5">
              {blocker.resolved ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white ${
                      blocker.resolved ? "bg-emerald-600" : "bg-rose-600"
                    }`}
                  >
                    {blocker.resolved ? "Resolved" : "Block"}
                  </span>
                  <span className="font-bold">{blocker.title}</span>
                </div>
                <p className="mt-1 leading-relaxed opacity-90">{blocker.explanation}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleResolveAlert(blocker.code)}
              className={`w-full shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-semibold shadow-xs transition sm:w-auto ${
                blocker.resolved
                  ? "border border-slate-200 bg-white/90 text-slate-700 hover:bg-white"
                  : "bg-gradient-to-r from-rose-600 to-red-600 text-white hover:brightness-105"
              }`}
            >
              {blocker.resolved ? "Reopen Alert" : "Doctor: Resolve"}
            </button>
          </div>
        </div>
      ))}

      {safety.warnings.map((warning) => (
        <div
          key={warning.code}
          className={`rounded-2xl border p-3.5 text-xs shadow-xs backdrop-blur-md transition ${
            warning.resolved
              ? "border-slate-200/70 bg-white/60 text-slate-600"
              : "border-amber-300/80 bg-amber-50/85 text-amber-950"
          }`}
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Warning
                  </span>
                  <span className="font-bold">{warning.title}</span>
                </div>
                <p className="mt-1 leading-relaxed opacity-90">{warning.explanation}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleResolveAlert(warning.code)}
              className="shrink-0 rounded-xl border border-amber-300/80 bg-white/85 px-3 py-1 text-[11px] font-semibold text-amber-900 hover:bg-white"
            >
              {warning.resolved ? "Reviewed" : "Mark Reviewed"}
            </button>
          </div>
        </div>
      ))}

      {hasMissing && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/75 px-4 py-2.5 text-xs text-amber-900 backdrop-blur-md">
          <span className="font-bold">Incomplete medication orders: </span>
          {safety.missingFields
            .map((m) => `${m.label} (missing: ${m.fields.join(", ")})`)
            .join(" • ")}
        </div>
      )}
    </div>
  );
}
