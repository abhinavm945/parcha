import { describe, expect, it } from "vitest";
import {
  checkAllergies,
  checkDuplicateIngredients,
  enforceMedicationFirewall,
  evaluateSafety,
  lookupDrugByBrand,
  validateMedication,
} from "@/lib/safety";
import type { ClinicalEncounter, MedicationOrder } from "@/lib/ai/extraction-schema";

function makeMed(overrides: Partial<MedicationOrder> = {}): MedicationOrder {
  return {
    id: "med-1",
    brand: null,
    ingredients: [],
    strength: null,
    dosage: null,
    route: "Oral",
    frequency: null,
    duration: null,
    morning: null,
    afternoon: null,
    night: null,
    foodTiming: null,
    classification: "new_doctor_order",
    evidenceQuote: "test quote",
    speaker: "doctor",
    missingFields: [],
    doctorConfirmed: false,
    ...overrides,
  };
}

function makeEncounter(overrides: Partial<ClinicalEncounter> = {}): ClinicalEncounter {
  return {
    chiefComplaints: [],
    symptoms: [],
    vitals: [],
    allergies: [],
    previousMedications: [],
    newPrescriptions: [],
    mentionedMedications: [],
    investigations: [],
    followUp: [],
    warningInstructions: [],
    ...overrides,
  };
}

describe("Drug catalog & brand normalization", () => {
  it("resolves Dolo 650 and Augmentin 625 variants", () => {
    expect(lookupDrugByBrand("Dolo")?.id).toBe("dolo-650");
    expect(lookupDrugByBrand("Dolo 650")?.id).toBe("dolo-650");
    expect(lookupDrugByBrand("Tab Augmentin 625")?.id).toBe("augmentin-625");
    expect(lookupDrugByBrand("Azithral 500")?.id).toBe("azithral");
    expect(lookupDrugByBrand("Pan-D")?.id).toBe("pan-d");
    expect(lookupDrugByBrand("Montair-LC")?.id).toBe("montair-lc");
  });

  it("returns null for unknown brand names without inventing ingredients", () => {
    expect(lookupDrugByBrand("MysteryPill 900")).toBeNull();
  });
});

describe("Missing-field detection", () => {
  it("flags all missing fields when only brand is given", () => {
    const order = makeMed({ brand: "Azithral" });
    expect(validateMedication(order)).toEqual([
      "Strength",
      "Dosage",
      "Frequency",
      "Duration",
    ]);
  });

  it("returns empty array when all required fields are present", () => {
    const order = makeMed({
      brand: "Dolo 650",
      ingredients: ["Paracetamol"],
      strength: "650 mg",
      dosage: "1 tab",
      frequency: "SOS",
      duration: "3 days",
    });
    expect(validateMedication(order)).toEqual([]);
  });
});

describe("Allergy hard-stop rules", () => {
  it("blocks Augmentin 625 when patient reports Penicillin rash", () => {
    const alerts = checkAllergies(
      [
        {
          id: "alg-1",
          substance: "Penicillin",
          reaction: "Rash",
          evidenceQuote: "Penicillin se rash hua tha",
          speaker: "patient",
        },
      ],
      [
        makeMed({
          id: "rx-aug",
          brand: "Augmentin 625",
          ingredients: ["Amoxicillin", "Clavulanic Acid"],
        }),
      ]
    );

    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("blocker");
    expect(alerts[0].resolved).toBe(false);
    expect(alerts[0].affectedMedicationIds).toContain("rx-aug");
  });

  it("marks allergy blocker resolved only when explicitly resolved by doctor", () => {
    const code = "ALLERGY_alg-1_rx-aug";
    const alerts = checkAllergies(
      [
        {
          id: "alg-1",
          substance: "Penicillin",
          reaction: "Rash",
          evidenceQuote: "Penicillin se rash hua tha",
          speaker: "patient",
        },
      ],
      [
        makeMed({
          id: "rx-aug",
          brand: "Augmentin 625",
          ingredients: ["Amoxicillin", "Clavulanic Acid"],
        }),
      ],
      new Set([code])
    );

    expect(alerts[0].resolved).toBe(true);
  });
});

describe("Duplicate active ingredient detection", () => {
  it("warns when Dolo 650 and Combiflam are both prescribed (shared Paracetamol)", () => {
    const alerts = checkDuplicateIngredients([
      makeMed({ id: "rx-1", brand: "Dolo 650", ingredients: ["Paracetamol"] }),
      makeMed({
        id: "rx-2",
        brand: "Combiflam",
        ingredients: ["Ibuprofen", "Paracetamol"],
      }),
    ]);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("warning");
    expect(alerts[0].title).toContain("Paracetamol");
  });

  it("warns when prior self-medication overlaps with new prescription", () => {
    const alerts = checkDuplicateIngredients(
      [
        makeMed({
          id: "rx-2",
          brand: "Combiflam",
          ingredients: ["Ibuprofen", "Paracetamol"],
        }),
      ],
      [
        makeMed({
          id: "prev-1",
          brand: "Dolo",
          ingredients: ["Paracetamol"],
          classification: "prior_self_medication",
        }),
      ]
    );

    expect(alerts).toHaveLength(1);
    expect(alerts[0].title).toContain("Prior self-medication overlap");
  });
});

describe("Medication classification firewall", () => {
  it("never allows prior_self_medication into newPrescriptions", () => {
    const encounter = makeEncounter({
      newPrescriptions: [
        makeMed({
          id: "sneaky-prior",
          brand: "Dolo",
          classification: "prior_self_medication",
        }),
      ],
    });

    const firewalled = enforceMedicationFirewall(encounter);
    expect(firewalled.newPrescriptions).toHaveLength(0);
    expect(firewalled.previousMedications).toHaveLength(1);
    expect(firewalled.previousMedications[0].id).toBe("sneaky-prior");
  });
});

describe("Full safety evaluation", () => {
  it("blocks approval on an empty encounter", () => {
    const empty = evaluateSafety(makeEncounter());
    expect(empty.canApprove).toBe(false);
  });

  it("blocks approval when allergy blocker or missing fields exist", () => {
    const encounter = makeEncounter({
      allergies: [
        {
          id: "alg-1",
          substance: "Penicillin",
          reaction: "Rash",
          evidenceQuote: "Penicillin rash",
          speaker: "patient",
        },
      ],
      newPrescriptions: [
        makeMed({
          id: "rx-1",
          brand: "Augmentin 625",
          strength: "625 mg",
          dosage: "1 tab",
          frequency: "BD",
          duration: "5 days",
        }),
      ],
    });

    const blocked = evaluateSafety(encounter);
    expect(blocked.canApprove).toBe(false);
    expect(blocked.blockers).toHaveLength(1);

    const resolved = evaluateSafety(encounter, [blocked.blockers[0].code]);
    expect(resolved.canApprove).toBe(true);
  });
});
