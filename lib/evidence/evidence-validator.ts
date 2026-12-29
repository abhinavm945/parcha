import type {
  AllergyRecord,
  ClinicalEncounter,
  ClinicalFact,
  MedicationOrder,
  TranscriptSegment,
} from "@/lib/ai/extraction-schema";

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,!?;:'"()[\]{}–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface QuoteVerificationResult {
  found: boolean;
  segmentId: string | null;
}

/**
 * Verifies whether an evidence quote actually appears in the transcript
 * (or in one of its timestamped segments).
 */
export function verifyEvidenceQuote(
  quote: string | null | undefined,
  transcript: string,
  segments: TranscriptSegment[] = []
): QuoteVerificationResult {
  if (!quote || !quote.trim()) {
    return { found: false, segmentId: null };
  }

  const normalizedQuote = normalizeForMatch(quote);
  if (!normalizedQuote || normalizedQuote.length < 2) {
    return { found: false, segmentId: null };
  }

  const normalizedTranscript = normalizeForMatch(transcript);
  if (!normalizedTranscript.includes(normalizedQuote)) {
    // Also check if all significant words appear in order in a single segment
    const quoteTokens = normalizedQuote.split(" ").filter((t) => t.length > 2);
    if (quoteTokens.length >= 2) {
      for (const seg of segments) {
        const normSeg = normalizeForMatch(seg.text);
        if (quoteTokens.every((tok) => normSeg.includes(tok))) {
          return { found: true, segmentId: seg.id };
        }
      }
    }
    return { found: false, segmentId: null };
  }

  // Find best matching segment if segments exist
  for (const seg of segments) {
    const normSeg = normalizeForMatch(seg.text);
    if (normSeg.includes(normalizedQuote)) {
      return { found: true, segmentId: seg.id };
    }
  }

  // Partial overlap with segment when quote spans segments
  const firstWords = normalizedQuote.split(" ").slice(0, 3).join(" ");
  if (firstWords) {
    for (const seg of segments) {
      if (normalizeForMatch(seg.text).includes(firstWords)) {
        return { found: true, segmentId: seg.id };
      }
    }
  }

  return { found: true, segmentId: segments[0]?.id ?? null };
}

function validateFacts(
  facts: ClinicalFact[],
  transcript: string,
  segments: TranscriptSegment[]
): { verified: ClinicalFact[]; rejected: ClinicalFact[] } {
  const verified: ClinicalFact[] = [];
  const rejected: ClinicalFact[] = [];

  for (const fact of facts) {
    const check = verifyEvidenceQuote(fact.evidenceQuote, transcript, segments);
    if (check.found) {
      verified.push({
        ...fact,
        segmentId: fact.segmentId ?? check.segmentId,
        evidenceStatus: "verified",
      });
    } else {
      rejected.push({
        ...fact,
        sourceStatus: "missing",
        evidenceStatus: "rejected",
      });
    }
  }

  return { verified, rejected };
}

function validateAllergies(
  allergies: AllergyRecord[],
  transcript: string,
  segments: TranscriptSegment[]
): { verified: AllergyRecord[]; rejected: AllergyRecord[] } {
  const verified: AllergyRecord[] = [];
  const rejected: AllergyRecord[] = [];

  for (const allergy of allergies) {
    const check = verifyEvidenceQuote(allergy.evidenceQuote, transcript, segments);
    if (check.found) {
      verified.push({
        ...allergy,
        segmentId: allergy.segmentId ?? check.segmentId,
        evidenceStatus: "verified",
      });
    } else {
      rejected.push({
        ...allergy,
        evidenceStatus: "rejected",
      });
    }
  }

  return { verified, rejected };
}

function validateMedications(
  meds: MedicationOrder[],
  transcript: string,
  segments: TranscriptSegment[]
): { verified: MedicationOrder[]; rejected: MedicationOrder[] } {
  const verified: MedicationOrder[] = [];
  const rejected: MedicationOrder[] = [];

  for (const med of meds) {
    const check = verifyEvidenceQuote(med.evidenceQuote, transcript, segments);
    if (check.found) {
      verified.push({
        ...med,
        segmentId: med.segmentId ?? check.segmentId,
      });
    } else {
      rejected.push(med);
    }
  }

  return { verified, rejected };
}

export interface EvidenceValidationOutput {
  encounter: ClinicalEncounter;
  rejectedCount: number;
  rejectedItems: string[];
}

/**
 * Validates every extracted clinical fact, allergy, and medication order
 * against the source transcript. Unsupported facts are rejected.
 */
export function validateEncounterEvidence(
  encounter: ClinicalEncounter,
  transcript: string,
  segments: TranscriptSegment[] = []
): EvidenceValidationOutput {
  const rejectedItems: string[] = [];

  const chief = validateFacts(encounter.chiefComplaints, transcript, segments);
  const symptoms = validateFacts(encounter.symptoms, transcript, segments);
  const vitals = validateFacts(encounter.vitals, transcript, segments);
  const investigations = validateFacts(encounter.investigations, transcript, segments);
  const followUp = validateFacts(encounter.followUp, transcript, segments);
  const allergies = validateAllergies(encounter.allergies, transcript, segments);
  const prevMeds = validateMedications(encounter.previousMedications, transcript, segments);
  const newMeds = validateMedications(encounter.newPrescriptions, transcript, segments);
  const mentionedMeds = validateMedications(
    encounter.mentionedMedications ?? [],
    transcript,
    segments
  );

  for (const r of [
    ...chief.rejected,
    ...symptoms.rejected,
    ...vitals.rejected,
    ...investigations.rejected,
    ...followUp.rejected,
  ]) {
    rejectedItems.push(`${r.label}: ${r.value ?? "N/A"}`);
  }
  for (const r of allergies.rejected) {
    rejectedItems.push(`Allergy: ${r.substance}`);
  }
  for (const r of [...prevMeds.rejected, ...newMeds.rejected, ...mentionedMeds.rejected]) {
    rejectedItems.push(`Medication: ${r.brand ?? r.ingredients.join("+")}`);
  }

  return {
    encounter: {
      ...encounter,
      chiefComplaints: chief.verified,
      symptoms: symptoms.verified,
      vitals: vitals.verified,
      allergies: allergies.verified,
      previousMedications: prevMeds.verified,
      newPrescriptions: newMeds.verified,
      mentionedMedications: mentionedMeds.verified,
      investigations: investigations.verified,
      followUp: followUp.verified,
    },
    rejectedCount: rejectedItems.length,
    rejectedItems,
  };
}
