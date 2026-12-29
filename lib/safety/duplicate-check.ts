import type { MedicationOrder, SafetyAlert } from "@/lib/ai/extraction-schema";
import { normalizeIngredient } from "./normalize";

/**
 * Detects duplicate active ingredients across new prescriptions,
 * and overlaps between prior self-medications and new prescriptions.
 */
export function checkDuplicateIngredients(
  newPrescriptions: MedicationOrder[],
  previousMedications: MedicationOrder[] = [],
  resolvedCodes: Set<string> = new Set()
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];

  // 1. Duplicate within newPrescriptions
  const ingredientMap = new Map<
    string,
    { display: string; meds: { id: string; label: string }[] }
  >();

  for (const med of newPrescriptions) {
    const label = med.brand || med.ingredients.join(" + ") || "Unnamed medication";
    const seenInMed = new Set<string>();
    for (const rawIng of med.ingredients) {
      const canonical = normalizeIngredient(rawIng);
      if (!canonical || seenInMed.has(canonical)) continue;
      seenInMed.add(canonical);

      const entry = ingredientMap.get(canonical) ?? { display: rawIng, meds: [] };
      entry.meds.push({ id: med.id, label });
      ingredientMap.set(canonical, entry);
    }
  }

  for (const [canonical, group] of ingredientMap.entries()) {
    if (group.meds.length > 1) {
      const code = `DUPLICATE_NEW_${canonical.toUpperCase().replace(/\s+/g, "_")}`;
      const medNames = group.meds.map((m) => m.label).join(" and ");
      alerts.push({
        code,
        severity: "warning",
        title: `Duplicate active ingredient: ${group.display}`,
        explanation: `Proposed orders ${medNames} share the active ingredient ${group.display}. Doctor must review potential duplicate exposure.`,
        affectedMedicationIds: group.meds.map((m) => m.id),
        resolved: resolvedCodes.has(code),
      });
    }
  }

  // 2. Overlap between prior/self-medication and newPrescriptions
  for (const prior of previousMedications) {
    const priorLabel = prior.brand || prior.ingredients.join(" + ") || "Prior medication";
    const priorIngredients = prior.ingredients.map((i) => normalizeIngredient(i));

    for (const med of newPrescriptions) {
      const newLabel = med.brand || med.ingredients.join(" + ") || "New medication";
      for (const rawIng of med.ingredients) {
        const canonical = normalizeIngredient(rawIng);
        if (canonical && priorIngredients.includes(canonical)) {
          const code = `OVERLAP_PRIOR_${prior.id}_${med.id}_${canonical.toUpperCase().replace(/\s+/g, "_")}`;
          alerts.push({
            code,
            severity: "warning",
            title: `Prior self-medication overlap: ${rawIng}`,
            explanation: `Patient reported taking ${priorLabel} (contains ${rawIng}). New order ${newLabel} also contains ${rawIng}. Verify timing and total daily dose.`,
            affectedMedicationIds: [med.id],
            resolved: resolvedCodes.has(code),
          });
        }
      }
    }
  }

  return alerts;
}
