import { describe, expect, it } from "vitest";
import { DEMO_CASES } from "@/data/demo-cases";
import { validateEncounterEvidence } from "@/lib/evidence/evidence-validator";
import { enforceMedicationFirewall, evaluateSafety } from "@/lib/safety";
import { renderPatientSlip } from "@/lib/patient/instruction-renderer";

describe("Core 3 Demo Cases (End-to-End Deterministic Pipeline)", () => {
  it("Case 1: Viral fever & self-medication trap", () => {
    const demo = DEMO_CASES[0];
    const evidence = validateEncounterEvidence(
      demo.fallbackEncounter,
      demo.transcript,
      demo.segments
    );
    expect(evidence.rejectedCount).toBe(0);

    const firewalled = enforceMedicationFirewall(evidence.encounter);
    expect(firewalled.previousMedications).toHaveLength(1);
    expect(firewalled.previousMedications[0].brand).toBe("Dolo");
    expect(firewalled.newPrescriptions).toHaveLength(1);
    expect(firewalled.newPrescriptions[0].brand).toBe("Azithral");
    expect(firewalled.newPrescriptions[0].strength).toBeNull();

    const safety = evaluateSafety(firewalled);
    expect(safety.canApprove).toBe(false);
    expect(safety.missingFields[0].fields).toEqual(
      expect.arrayContaining(["Strength", "Dosage", "Frequency", "Duration"])
    );
  });

  it("Case 2: Allergy conflict (Penicillin/Augmentin) & duplicate Paracetamol", () => {
    const demo = DEMO_CASES[1];
    const evidence = validateEncounterEvidence(
      demo.fallbackEncounter,
      demo.transcript,
      demo.segments
    );
    expect(evidence.rejectedCount).toBe(0);

    const safety = evaluateSafety(evidence.encounter);
    expect(safety.blockers).toHaveLength(1);
    expect(safety.blockers[0].title).toContain("Penicillin");
    expect(safety.warnings.some((w) => w.title.includes("Paracetamol"))).toBe(true);
    expect(safety.canApprove).toBe(false);
  });

  it("Case 3: Hypertension & Diabetes follow-up (speaker & missed med)", () => {
    const demo = DEMO_CASES[2];
    const evidence = validateEncounterEvidence(
      demo.fallbackEncounter,
      demo.transcript,
      demo.segments
    );
    expect(evidence.rejectedCount).toBe(0);

    const enc = enforceMedicationFirewall(evidence.encounter);
    expect(enc.vitals[0].value).toBe("150/90 mmHg");
    expect(enc.vitals[0].speaker).toBe("doctor");
    expect(enc.previousMedications[0].brand).toBe("Telma");
    expect(enc.previousMedications[0].speaker).toBe("attendant");
    expect(enc.newPrescriptions).toHaveLength(0);
    expect(enc.investigations[0].label).toBe("HbA1c");
  });
});

describe("Adversarial & Edge-Case Scenarios", () => {
  it("Negation: 'Bukhar nahi hai' preserves negated=true", () => {
    const transcript = "Patient: Bukhar nahi hai, sirf gale mein dard hai.";
    const evidence = validateEncounterEvidence(
      {
        chiefComplaints: [
          {
            id: "cc-neg",
            label: "Fever",
            value: "Absent",
            evidenceQuote: "Bukhar nahi hai",
            sourceStatus: "explicit",
            speaker: "patient",
            negated: true,
            familyHistory: false,
          },
        ],
        symptoms: [],
        vitals: [],
        allergies: [],
        previousMedications: [],
        newPrescriptions: [],
        mentionedMedications: [],
        investigations: [],
        followUp: [],
        warningInstructions: [],
      },
      transcript
    );
    expect(evidence.encounter.chiefComplaints[0].negated).toBe(true);
  });

  it("Family history: 'Father has diabetes' preserves familyHistory=true", () => {
    const transcript = "Patient: Father has diabetes, mujhe nahi hai.";
    const evidence = validateEncounterEvidence(
      {
        chiefComplaints: [],
        symptoms: [
          {
            id: "sym-fh",
            label: "Diabetes (Family History)",
            value: "Father",
            evidenceQuote: "Father has diabetes",
            sourceStatus: "explicit",
            speaker: "patient",
            negated: false,
            familyHistory: true,
          },
        ],
        vitals: [],
        allergies: [],
        previousMedications: [],
        newPrescriptions: [],
        mentionedMedications: [],
        investigations: [],
        followUp: [],
        warningInstructions: [],
      },
      transcript
    );
    expect(evidence.encounter.symptoms[0].familyHistory).toBe(true);
  });

  it("Unknown brand triggers manual verification warning", () => {
    const safety = evaluateSafety({
      chiefComplaints: [],
      symptoms: [],
      vitals: [],
      allergies: [],
      previousMedications: [],
      newPrescriptions: [
        {
          id: "rx-unk",
          brand: "Zyntrax-X",
          ingredients: [],
          strength: "100 mg",
          dosage: "1 tab",
          route: "Oral",
          frequency: "OD",
          duration: "5 days",
          morning: 1,
          afternoon: 0,
          night: 0,
          foodTiming: "PC",
          classification: "new_doctor_order",
          evidenceQuote: "Zyntrax-X de rahe hain",
          speaker: "doctor",
          missingFields: [],
          doctorConfirmed: false,
        },
      ],
      mentionedMedications: [],
      investigations: [],
      followUp: [],
      warningInstructions: [],
    });

    expect(safety.warnings.some((w) => w.title.includes("Unverified medicine identity"))).toBe(true);
  });

  it("Patient slip never invents missing food/duration instructions", () => {
    const slip = renderPatientSlip(DEMO_CASES[0].fallbackEncounter, "en");
    expect(slip.medications[0].hasMissingInfo).toBe(true);
    expect(slip.medications[0].durationLine).toContain("Confirm with doctor");
    expect(slip.medications[0].foodLine).toContain("Doctor clarification needed");
  });
});
