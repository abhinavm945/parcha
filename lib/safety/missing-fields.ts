import type { MedicationOrder } from "@/lib/ai/extraction-schema";

/**
 * Deterministic missing-field validator for medication orders.
 * Never invents defaults; flags every absent required prescribing field.
 */
export function validateMedication(order: MedicationOrder): string[] {
  const missing: string[] = [];

  if (!order.brand?.trim() && order.ingredients.length === 0) {
    missing.push("Medicine identity");
  }
  if (!order.strength?.trim()) {
    missing.push("Strength");
  }
  if (!order.dosage?.trim()) {
    missing.push("Dosage");
  }
  if (!order.frequency?.trim()) {
    missing.push("Frequency");
  }
  if (!order.duration?.trim()) {
    missing.push("Duration");
  }

  return missing;
}
