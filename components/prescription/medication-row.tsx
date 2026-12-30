"use client";

import type { FoodTiming, MedicationOrder } from "@/lib/ai/extraction-schema";
import { lookupDrugByBrand } from "@/lib/safety";
import { Quote, Trash2, AlertCircle } from "lucide-react";

interface MedicationRowProps {
  order: MedicationOrder;
  hasBlocker: boolean;
  onChange: (updated: MedicationOrder) => void;
  onRemove: (id: string) => void;
  onHighlightEvidence: (segmentId: string | null | undefined, quote: string | null) => void;
}

export function MedicationRow({
  order,
  hasBlocker,
  onChange,
  onRemove,
  onHighlightEvidence,
}: MedicationRowProps) {
  const isMissing = (field: string) => order.missingFields.includes(field);
  const catalogMatch = order.brand ? lookupDrugByBrand(order.brand) : null;
  const catalogStrengths = catalogMatch
    ? Array.from(
        new Set(
          catalogMatch.formulations
            .map((f) => f.strength)
            .filter((s): s is string => Boolean(s))
        )
      )
    : [];

  function updateField<K extends keyof MedicationOrder>(
    key: K,
    value: MedicationOrder[K]
  ) {
    onChange({
      ...order,
      [key]: value,
    });
  }

  function parseSlot(raw: string): number | null {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  return (
    <div
      className={`rounded-2xl border p-3.5 transition-all backdrop-blur-md ${
        hasBlocker
          ? "border-rose-300/90 bg-rose-50/75 shadow-sm shadow-rose-500/10"
          : order.missingFields.length > 0
            ? "border-amber-300/80 bg-amber-50/60 shadow-xs"
            : "glass-card"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={order.brand ?? ""}
              placeholder="Brand name (e.g. Azithral)"
              onChange={(e) => updateField("brand", e.target.value || null)}
              className="glass-input w-full rounded-lg px-2.5 py-1 text-sm font-bold text-slate-900 focus:outline-none sm:max-w-[220px]"
            />
            {order.catalogMatched ? (
              <span className="rounded-full bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-500/25">
                ✓ Catalog Verified
              </span>
            ) : (
              <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                Manual / Unlisted
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">Salt:</span>
            <input
              type="text"
              value={order.ingredients.join(" + ")}
              placeholder="Active ingredient(s)"
              onChange={(e) =>
                updateField(
                  "ingredients",
                  e.target.value
                    .split("+")
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
              className="w-full max-w-[280px] rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-slate-700 hover:border-slate-200/80 focus:border-teal-600 focus:bg-white/90 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {order.evidenceQuote && (
            <button
              type="button"
              onClick={() =>
                onHighlightEvidence(order.segmentId, order.evidenceQuote)
              }
              title={`Evidence: "${order.evidenceQuote}"`}
              className="inline-flex items-center gap-1 rounded-lg border border-white/80 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs backdrop-blur-sm transition hover:bg-white"
            >
              <Quote className="h-3 w-3 text-teal-700" />
              Evidence
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemove(order.id)}
            title="Remove medication"
            className="rounded-lg border border-white/80 bg-white/75 p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Editable clinical fields */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
        <div>
          <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Strength {isMissing("Strength") && <span className="text-amber-600">*</span>}
          </label>
          <input
            type="text"
            value={order.strength ?? ""}
            placeholder="e.g. 500 mg"
            onChange={(e) => updateField("strength", e.target.value || null)}
            className={`w-full rounded-lg border px-2 py-1 text-xs focus:outline-none ${
              isMissing("Strength")
                ? "border-amber-400/90 bg-amber-50/80"
                : "glass-input"
            }`}
          />
        </div>

        <div>
          <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Dosage {isMissing("Dosage") && <span className="text-amber-600">*</span>}
          </label>
          <input
            type="text"
            value={order.dosage ?? ""}
            placeholder="e.g. 1 tab"
            onChange={(e) => updateField("dosage", e.target.value || null)}
            className={`w-full rounded-lg border px-2 py-1 text-xs focus:outline-none ${
              isMissing("Dosage")
                ? "border-amber-400/90 bg-amber-50/80"
                : "glass-input"
            }`}
          />
        </div>

        <div>
          <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Frequency {isMissing("Frequency") && <span className="text-amber-600">*</span>}
          </label>
          <input
            type="text"
            value={order.frequency ?? ""}
            placeholder="OD / BD / SOS"
            onChange={(e) => updateField("frequency", e.target.value || null)}
            className={`w-full rounded-lg border px-2 py-1 text-xs focus:outline-none ${
              isMissing("Frequency")
                ? "border-amber-400/90 bg-amber-50/80"
                : "glass-input"
            }`}
          />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            M - A - N
          </label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              max={9}
              aria-label="Morning dose"
              value={order.morning ?? ""}
              placeholder="-"
              onChange={(e) => updateField("morning", parseSlot(e.target.value))}
              className="glass-input w-full rounded-lg px-1 py-1 text-center text-xs focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={9}
              aria-label="Afternoon dose"
              value={order.afternoon ?? ""}
              placeholder="-"
              onChange={(e) => updateField("afternoon", parseSlot(e.target.value))}
              className="glass-input w-full rounded-lg px-1 py-1 text-center text-xs focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={9}
              aria-label="Night dose"
              value={order.night ?? ""}
              placeholder="-"
              onChange={(e) => updateField("night", parseSlot(e.target.value))}
              className="glass-input w-full rounded-lg px-1 py-1 text-center text-xs focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Food
          </label>
          <select
            aria-label="Food timing"
            value={order.foodTiming ?? ""}
            onChange={(e) =>
              updateField(
                "foodTiming",
                (e.target.value || null) as FoodTiming
              )
            }
            className="glass-input w-full rounded-lg px-2 py-1 text-xs focus:outline-none"
          >
            <option value="">--</option>
            <option value="PC">PC (After)</option>
            <option value="AC">AC (Before)</option>
            <option value="ANY">Any</option>
          </select>
        </div>

        <div>
          <label className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Duration {isMissing("Duration") && <span className="text-amber-600">*</span>}
          </label>
          <input
            type="text"
            value={order.duration ?? ""}
            placeholder="e.g. 5 days"
            onChange={(e) => updateField("duration", e.target.value || null)}
            className={`w-full rounded-lg border px-2 py-1 text-xs focus:outline-none ${
              isMissing("Duration")
                ? "border-amber-400/90 bg-amber-50/80"
                : "glass-input"
            }`}
          />
        </div>
      </div>

      {order.missingFields.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-amber-800">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>Missing: {order.missingFields.join(", ")} — doctor must complete.</span>
          </div>
          {isMissing("Strength") && catalogStrengths.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-slate-500">Catalog strengths:</span>
              {catalogStrengths.map((str) => (
                <button
                  key={str}
                  type="button"
                  onClick={() => updateField("strength", str)}
                  className="rounded-full border border-amber-300/90 bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 shadow-2xs transition hover:bg-amber-100"
                >
                  + {str}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
