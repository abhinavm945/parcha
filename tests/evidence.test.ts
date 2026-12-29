import { describe, expect, it } from "vitest";
import { validateEncounterEvidence, verifyEvidenceQuote } from "@/lib/evidence/evidence-validator";
import type { ClinicalEncounter } from "@/lib/ai/extraction-schema";

describe("Evidence quote verification", () => {
  const transcript = "Subah se bukhar hai, teen din se khansi bhi hai.";

  it("verifies quotes present in transcript", () => {
    expect(verifyEvidenceQuote("Subah se bukhar hai", transcript).found).toBe(true);
    expect(verifyEvidenceQuote("teen din se khansi bhi hai", transcript).found).toBe(true);
  });

  it("rejects hallucinated quotes not present in transcript", () => {
    expect(verifyEvidenceQuote("Blood pressure 120/80", transcript).found).toBe(false);
    expect(verifyEvidenceQuote(null, transcript).found).toBe(false);
  });

  it("strips unsupported facts from encounter while keeping supported ones", () => {
    const encounter: ClinicalEncounter = {
      chiefComplaints: [
        {
          id: "cc-1",
          label: "Fever",
          value: "Since morning",
          evidenceQuote: "Subah se bukhar hai",
          sourceStatus: "explicit",
          speaker: "patient",
          negated: false,
          familyHistory: false,
        },
      ],
      symptoms: [],
      vitals: [
        {
          id: "vit-hallucinated",
          label: "Blood Pressure",
          value: "120/80",
          evidenceQuote: "BP 120/80 normal",
          sourceStatus: "explicit",
          speaker: "doctor",
          negated: false,
          familyHistory: false,
        },
      ],
      allergies: [],
      previousMedications: [],
      newPrescriptions: [],
      mentionedMedications: [],
      investigations: [],
      followUp: [],
      warningInstructions: [],
    };

    const result = validateEncounterEvidence(encounter, transcript);
    expect(result.encounter.chiefComplaints).toHaveLength(1);
    expect(result.encounter.vitals).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });
});
