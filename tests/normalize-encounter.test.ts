import { describe, expect, it } from "vitest";
import { ClinicalEncounterSchema } from "@/lib/ai/extraction-schema";
import { normalizeRawEncounterJson } from "@/lib/ai/normalize-encounter";

describe("LLM raw JSON normalizer", () => {
  it("coerces plain strings in followUp/investigations/chiefComplaints into valid ClinicalFact objects", () => {
    const raw = {
      chiefComplaints: ["Fever", "Fever", "Cough"],
      symptoms: [],
      vitals: [],
      allergies: [],
      previousMedications: [],
      newPrescriptions: [
        {
          brand: "Dolo 650",
          ingredients: "Paracetamol",
          strength: "650 mg",
          dosage: "1 tab",
          frequency: "TDS",
          duration: "3 days",
          morning: "1",
          afternoon: "1",
          night: "1",
          foodTiming: "pc",
          speaker: "Doctor",
          evidenceQuote: "Dolo 650 teen baar 3 din",
        },
      ],
      investigations: ["CBC"],
      followUp: ["3 din baad dikhana", "paani zyada piyo"],
    };

    const normalized = normalizeRawEncounterJson(raw);
    const parsed = ClinicalEncounterSchema.safeParse(normalized);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.chiefComplaints).toHaveLength(2); // deduplicated
      expect(parsed.data.followUp).toHaveLength(2);
      expect(parsed.data.investigations[0].label).toBe("CBC");
      expect(parsed.data.newPrescriptions[0].morning).toBe(1);
      expect(parsed.data.newPrescriptions[0].foodTiming).toBe("PC");
      expect(parsed.data.newPrescriptions[0].speaker).toBe("doctor");
    }
  });

  it("deduplicates symptoms against chiefComplaints and extracts spoken strength from brand name only when numeric", () => {
    const raw = {
      chiefComplaints: [{ label: "Fever", value: "Since last night" }],
      symptoms: [{ label: "Fever", value: null }, { label: "Cough", value: null }],
      newPrescriptions: [
        { brand: "Dolo 650", strength: null },
        { brand: "Azithral", strength: null },
      ],
    };

    const normalized = normalizeRawEncounterJson(raw);
    expect(normalized.chiefComplaints).toHaveLength(1);
    expect(normalized.symptoms).toHaveLength(1);
    expect(normalized.symptoms[0].label).toBe("Cough");
    expect(normalized.newPrescriptions[0].strength).toBe("650 mg");
    expect(normalized.newPrescriptions[1].strength).toBeNull();
  });
});
