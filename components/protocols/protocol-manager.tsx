"use client";

import type { ClinicProtocol } from "@/lib/ai/extraction-schema";
import { BookmarkCheck, Play, Trash2 } from "lucide-react";

interface ProtocolManagerProps {
  protocols: ClinicProtocol[];
  onApplyProtocol: (protocol: ClinicProtocol) => void;
  onDeleteProtocol: (id: string) => void;
}

export function ProtocolManager({
  protocols,
  onApplyProtocol,
  onDeleteProtocol,
}: ProtocolManagerProps) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3 text-xs text-teal-900">
        <strong>Day-2 Clinic Protocols (Local Browser Storage):</strong> Save generic, doctor-authored prescription templates for fast reuse. No patient names, transcripts, or audio are ever stored. Applying a protocol creates an editable draft that still requires doctor approval and safety checks.
      </div>

      {protocols.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
          No saved protocols yet. Build a prescription on the Doctor Parcha tab and click &ldquo;Save Protocol&rdquo;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {protocols.map((protocol) => (
            <div
              key={protocol.id}
              className="glass-panel rounded-2xl p-3.5"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <BookmarkCheck className="h-4 w-4 text-teal-700" />
                    <h4 className="text-sm font-bold text-slate-900">
                      {protocol.name}
                    </h4>
                  </div>
                  {protocol.description && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {protocol.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onApplyProtocol(protocol)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Play className="h-3 w-3" />
                    Load into Rx Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProtocol(protocol.id)}
                    title="Delete protocol"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {protocol.medications.map((m, idx) => (
                  <span
                    key={`${protocol.id}-m-${idx}`}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {m.brand || m.ingredients.join("+")} {m.strength ?? ""} •{" "}
                    {m.frequency ?? ""} ({m.duration ?? ""})
                  </span>
                ))}
                {protocol.defaultInvestigations.map((inv, idx) => (
                  <span
                    key={`${protocol.id}-i-${idx}`}
                    className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800"
                  >
                    Test: {inv}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
