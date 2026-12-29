"use client";

import { DEMO_CASES, type DemoCase } from "@/data/demo-cases";
import { Sparkles, ArrowUpRight } from "lucide-react";

interface DemoCasesProps {
  activeCaseId: string | null;
  onSelectCase: (demoCase: DemoCase) => void;
}

export function DemoCases({ activeCaseId, onSelectCase }: DemoCasesProps) {
  return (
    <div className="glass-panel rounded-2xl p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <Sparkles className="h-3.5 w-3.5 text-teal-600" />
          3 Synthetic Demo Scenarios
        </span>
        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200/70">
          1-click offline-ready
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {DEMO_CASES.map((demo) => {
          const isActive = activeCaseId === demo.id;
          return (
            <button
              key={demo.id}
              type="button"
              onClick={() => onSelectCase(demo)}
              className={`group relative flex flex-col items-start rounded-xl p-3 text-left transition-all duration-200 ${
                isActive
                  ? "bg-gradient-to-br from-teal-50/90 to-cyan-50/80 ring-2 ring-teal-500/60 shadow-md shadow-teal-600/10"
                  : "glass-card hover:-translate-y-0.5 hover:bg-white/80 hover:shadow-md"
              }`}
            >
              <div className="mb-1.5 flex w-full items-center justify-between gap-1">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                    isActive
                      ? "bg-teal-600 text-white ring-teal-600"
                      : "bg-white/80 text-teal-800 ring-teal-200/70"
                  }`}
                >
                  {demo.tag}
                </span>
                <ArrowUpRight
                  className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                    isActive ? "text-teal-700" : "text-slate-400"
                  }`}
                />
              </div>
              <span className="line-clamp-2 text-xs font-bold text-slate-900">
                {demo.title.replace(/^Case \d+ — /, "")}
              </span>
              <span className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                {demo.subtitle}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
