"use client";

import { RotateCcw, ShieldAlert, Stethoscope, PlusCircle, Sparkles } from "lucide-react";

interface PatientHeaderProps {
  patientId: string;
  patientLabel: string;
  isApproved: boolean;
  onReset: () => void;
}

export function PatientHeader({
  patientId,
  patientLabel,
  isApproved,
  onReset,
}: PatientHeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/70 bg-white/70 backdrop-blur-xl shadow-[0_4px_24px_-8px_rgba(15,23,42,0.08)]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2.5 px-3 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-700 text-white shadow-md shadow-teal-700/25 ring-1 ring-white/40 sm:h-10 sm:w-10">
            <Stethoscope className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="bg-gradient-to-r from-slate-900 via-teal-900 to-slate-800 bg-clip-text text-base font-extrabold tracking-tight text-transparent sm:text-lg">
                Parcha OPD
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-500/25 backdrop-blur-sm sm:px-2.5 sm:text-[11px]">
                <Sparkles className="h-2.5 w-2.5 text-teal-600" />
                Hinglish Scribe
              </span>
              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-500/25 backdrop-blur-sm sm:px-2.5 sm:text-[11px]">
                Synthetic Prototype
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500 sm:text-xs">
              Encounter <span className="font-mono font-semibold text-slate-700">#{patientId}</span> • {patientLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isApproved && (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-500/30 backdrop-blur-sm">
              ✓ Doctor Approved
            </span>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/80 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white hover:shadow-sm"
          >
            <PlusCircle className="h-3.5 w-3.5 text-teal-700" />
            New Encounter
          </button>
          <button
            type="button"
            onClick={onReset}
            title="Clear encounter and reset workspace"
            className="inline-flex items-center gap-1 rounded-xl border border-white/70 bg-slate-100/70 px-3 py-1.5 text-xs font-medium text-slate-600 backdrop-blur-md transition hover:bg-white/90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="border-t border-amber-200/50 bg-amber-50/55 px-4 py-1.5 text-center text-[11px] text-amber-900/90 backdrop-blur-md sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          Parcha is an AI-assisted clinical documentation prototype using synthetic data only. It does not diagnose, prescribe, or replace clinical judgment. All generated content requires verification by a qualified doctor.
        </span>
      </div>
    </header>
  );
}
