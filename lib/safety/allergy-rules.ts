import type { AllergyRecord, MedicationOrder, SafetyAlert } from "@/lib/ai/extraction-schema";
import { normalizeIngredient, normalizeText } from "./normalize";

/**
 * Explicit, clinically reviewed allergy-to-ingredient mapping.
 * Broad cross-reaction assumptions are intentionally avoided.
 */
const REVIEWED_ALLERGY_CLASS_MAP: Record<string, string[]> = {
  penicillin: ["penicillin", "amoxicillin", "ampicillin", "piperacillin", "cloxacillin"],
  sulfa: ["sulfamethoxazole", "sulfasalazine", "sulfadiazine"],
  nsaid: ["ibuprofen", "diclofenac", "aceclofenac", "naproxen", "aspirin"],
};

export function checkAllergies(
  allergies: AllergyRecord[],
  newPrescriptions: MedicationOrder[],
  resolvedCodes: Set<string> = new Set()
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];

  for (const allergy of allergies) {
    const substance = normalizeIngredient(allergy.substance);
    if (!substance) continue;

    const matchedTargets = new Set<string>([substance]);
    for (const [allergyKey, classMembers] of Object.entries(REVIEWED_ALLERGY_CLASS_MAP)) {
      if (substance.includes(allergyKey)) {
        for (const member of classMembers) {
          matchedTargets.add(member);
        }
      }
    }

    for (const med of newPrescriptions) {
      const medLabel = med.brand || med.ingredients.join(" + ") || "Unnamed medication";
      const medIngredients = med.ingredients.map((i) => normalizeIngredient(i));

      const matchedIngredient = medIngredients.find((ing) =>
        Array.from(matchedTargets).some((target) => ing === target || ing.includes(target))
      );

      // Also check direct brand/substance mention if ingredients are empty
      const brandMatch =
        !matchedIngredient &&
        normalizeText(med.brand).includes(substance);

      if (matchedIngredient || brandMatch) {
        const code = `ALLERGY_${allergy.id}_${med.id}`;
        const matchedDisplay = matchedIngredient || med.brand || allergy.substance;
        const reactionText = allergy.reaction ? ` (${allergy.reaction})` : "";

        alerts.push({
          code,
          severity: "blocker",
          title: `Allergy conflict: ${allergy.substance} vs ${medLabel}`,
          explanation: `Patient-reported allergy to ${allergy.substance}${reactionText}. Proposed order ${medLabel} contains ${matchedDisplay}. Doctor review and explicit resolution required before approval.`,
          affectedMedicationIds: [med.id],
          resolved: resolvedCodes.has(code),
        });
      }
    }
  }

  return alerts;
}
