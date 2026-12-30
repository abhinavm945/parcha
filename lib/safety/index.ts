import type {
  ClinicalEncounter,
  MedicationOrder,
  SafetyAlert,
  SafetyResult,
} from "@/lib/ai/extraction-schema";
import { checkAllergies } from "./allergy-rules";
import { getCatalogIngredients, lookupDrugByBrand } from "./drug-catalog";
import { checkDuplicateIngredients } from "./duplicate-check";
import { validateMedication } from "./missing-fields";

/**
 * Enriches medication orders with verified catalog active ingredients
 * without ever inventing unspoken strength, dosage, frequency, or duration.
 */
export function enrichMedicationOrder(order: MedicationOrder): MedicationOrder {
  const catalogEntry = lookupDrugByBrand(order.brand);
  const ingredients =
    order.ingredients.length > 0
      ? order.ingredients
      : catalogEntry
        ? getCatalogIngredients(catalogEntry)
        : [];

  const updated: MedicationOrder = {
    ...order,
    ingredients,
    catalogMatched: Boolean(catalogEntry),
    catalogId: catalogEntry?.id ?? null,
  };

  return {
    ...updated,
    missingFields: validateMedication(updated),
  };
}

/**
 * Medication classification firewall:
 * Ensures prior/self-medications never enter newPrescriptions automatically.
 */
export function enforceMedicationFirewall(
  encounter: ClinicalEncounter
): ClinicalEncounter {
  const prior: MedicationOrder[] = [];
  const newOrders: MedicationOrder[] = [];
  const mentioned: MedicationOrder[] = [];

  for (const med of encounter.previousMedications) {
    const enriched = enrichMedicationOrder(med);
    if (enriched.classification === "mentioned_only") {
      mentioned.push(enriched);
    } else {
      // Never allow prior_self_medication to enter newOrders
      prior.push({
        ...enriched,
        classification: "prior_self_medication",
      });
    }
  }

  for (const med of encounter.newPrescriptions) {
    const enriched = enrichMedicationOrder(med);
    if (enriched.classification === "prior_self_medication") {
      prior.push(enriched);
    } else if (enriched.classification === "mentioned_only") {
      mentioned.push(enriched);
    } else {
      newOrders.push({
        ...enriched,
        classification: "new_doctor_order",
      });
    }
  }

  for (const med of encounter.mentionedMedications ?? []) {
    const enriched = enrichMedicationOrder(med);
    if (enriched.classification === "prior_self_medication") {
      prior.push(enriched);
    } else {
      mentioned.push({
        ...enriched,
        classification: "mentioned_only",
      });
    }
  }

  return {
    ...encounter,
    previousMedications: prior,
    newPrescriptions: newOrders,
    mentionedMedications: mentioned,
  };
}

/**
 * Runs the complete deterministic safety engine on a ClinicalEncounter.
 */
export function evaluateSafety(
  encounter: ClinicalEncounter,
  resolvedAlertCodes: string[] = []
): SafetyResult {
  const resolvedSet = new Set(resolvedAlertCodes);
  const safeEncounter = enforceMedicationFirewall(encounter);

  const allergyAlerts = checkAllergies(
    safeEncounter.allergies,
    safeEncounter.newPrescriptions,
    resolvedSet
  );

  const duplicateAlerts = checkDuplicateIngredients(
    safeEncounter.newPrescriptions,
    safeEncounter.previousMedications,
    resolvedSet
  );

  const unverifiedBrandAlerts: SafetyAlert[] = [];
  const missingFieldsSummary: SafetyResult["missingFields"] = [];

  for (const med of safeEncounter.newPrescriptions) {
    const label = med.brand || med.ingredients.join(" + ") || "Unnamed medication";
    const missing = validateMedication(med);
    if (missing.length > 0) {
      missingFieldsSummary.push({
        medicationId: med.id,
        label,
        fields: missing,
      });
    }

    if (!med.catalogMatched && med.ingredients.length === 0) {
      const code = `UNVERIFIED_BRAND_${med.id}`;
      unverifiedBrandAlerts.push({
        code,
        severity: "warning",
        title: `Unverified medicine identity: ${label}`,
        explanation: `"${label}" is not in the verified Indian drug catalog and has no listed active ingredients. Doctor must manually verify the salt composition.`,
        affectedMedicationIds: [med.id],
        resolved: resolvedSet.has(code),
      });
    }
  }

  const allAlerts = [...allergyAlerts, ...duplicateAlerts, ...unverifiedBrandAlerts];
  const blockers = allAlerts.filter((a) => a.severity === "blocker");
  const warnings = allAlerts.filter((a) => a.severity === "warning");

  const hasUnresolvedBlockers = blockers.some((b) => !b.resolved);
  const hasMissingFields = missingFieldsSummary.length > 0;
  const hasActionableContent =
    safeEncounter.newPrescriptions.length > 0 ||
    safeEncounter.investigations.length > 0 ||
    safeEncounter.followUp.length > 0 ||
    safeEncounter.chiefComplaints.length > 0;

  return {
    blockers,
    warnings,
    missingFields: missingFieldsSummary,
    requiresDoctorApproval: true,
    canApprove: hasActionableContent && !hasUnresolvedBlockers && !hasMissingFields,
  };
}

export { validateMedication } from "./missing-fields";
export { lookupDrugByBrand, DRUG_CATALOG } from "./drug-catalog";
export { checkAllergies } from "./allergy-rules";
export { checkDuplicateIngredients } from "./duplicate-check";
