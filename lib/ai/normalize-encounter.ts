import type {
  ClinicalEncounter,
  ClinicalFact,
  MedicationOrder,
  Speaker,
} from "./extraction-schema";

function normalizeSpeaker(raw: unknown): Speaker {
  if (typeof raw !== "string") return "unknown";
  const s = raw.toLowerCase().trim();
  if (s === "patient" || s === "doctor" || s === "attendant") return s;
  return "unknown";
}

function normalizeFactList(
  rawList: unknown,
  prefix: string,
  deduplicate = false
): ClinicalFact[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: ClinicalFact[] = [];

  rawList.forEach((item, idx) => {
    let fact: ClinicalFact;
    if (typeof item === "string") {
      fact = {
        id: `${prefix}-${idx + 1}`,
        label: item.trim(),
        value: null,
        evidenceQuote: item.trim(),
        sourceStatus: "explicit",
        speaker: "unknown",
        negated: false,
        familyHistory: false,
      };
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const label =
        typeof obj.label === "string" && obj.label.trim()
          ? obj.label.trim()
          : typeof obj.name === "string"
            ? obj.name.trim()
            : "Finding";
      const val =
        typeof obj.value === "string" || typeof obj.value === "number"
          ? obj.value
          : null;
      const quote =
        typeof obj.evidenceQuote === "string" && obj.evidenceQuote.trim()
          ? obj.evidenceQuote.trim()
          : null;
      const status =
        obj.sourceStatus === "explicit" ||
        obj.sourceStatus === "uncertain" ||
        obj.sourceStatus === "missing"
          ? obj.sourceStatus
          : quote
            ? "explicit"
            : "missing";

      fact = {
        id: typeof obj.id === "string" && obj.id.trim() ? obj.id : `${prefix}-${idx + 1}`,
        label,
        value: val,
        evidenceQuote: quote,
        segmentId: typeof obj.segmentId === "string" ? obj.segmentId : null,
        sourceStatus: status,
        speaker: normalizeSpeaker(obj.speaker),
        negated: Boolean(obj.negated),
        familyHistory: Boolean(obj.familyHistory),
      };
    } else {
      return;
    }

    if (deduplicate) {
      const key = `${fact.label.toLowerCase()}::${String(fact.value ?? "").toLowerCase()}::${fact.negated}`;
      if (seen.has(key)) return;
      seen.add(key);
    }

    result.push(fact);
  });

  return result;
}

function normalizeDoseNumber(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function normalizeFoodTiming(raw: unknown): "AC" | "PC" | "ANY" | null {
  if (typeof raw !== "string") return null;
  const upper = raw.toUpperCase().trim();
  if (upper === "AC" || upper === "PC" || upper === "ANY") return upper;
  return null;
}

function normalizeMedList(
  rawList: unknown,
  defaultClass: MedicationOrder["classification"],
  prefix: string
): MedicationOrder[] {
  if (!Array.isArray(rawList)) return [];
  const result: MedicationOrder[] = [];

  rawList.forEach((item, idx) => {
    if (typeof item === "string") {
      result.push({
        id: `${prefix}-${idx + 1}`,
        brand: item.trim(),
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
        classification: defaultClass,
        evidenceQuote: item.trim(),
        speaker: "unknown",
        missingFields: [],
        doctorConfirmed: false,
      });
      return;
    }

    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;

    const ingredients = Array.isArray(obj.ingredients)
      ? obj.ingredients.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : typeof obj.ingredients === "string"
        ? obj.ingredients
            .split("+")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    const classification =
      obj.classification === "prior_self_medication" ||
      obj.classification === "new_doctor_order" ||
      obj.classification === "mentioned_only"
        ? obj.classification
        : defaultClass;

    const brand =
      typeof obj.brand === "string" && obj.brand.trim() ? obj.brand.trim() : null;
    let strength =
      typeof obj.strength === "string" && obj.strength.trim()
        ? obj.strength.trim()
        : null;

    // If strength was spoken directly inside the brand name (e.g. "Dolo 650", "Augmentin 625"),
    // extract it without inventing anything for bare brand names (e.g. "Azithral").
    if (!strength && brand) {
      const m = brand.match(/\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|gm|ml|iu)?\b$/i);
      if (m) {
        strength = `${m[1]} ${m[2] ? m[2].toLowerCase() : "mg"}`;
      }
    }

    result.push({
      id: typeof obj.id === "string" && obj.id.trim() ? obj.id : `${prefix}-${idx + 1}`,
      brand,
      ingredients,
      strength,
      dosage:
        typeof obj.dosage === "string" && obj.dosage.trim() ? obj.dosage.trim() : null,
      route: typeof obj.route === "string" && obj.route.trim() ? obj.route.trim() : "Oral",
      frequency:
        typeof obj.frequency === "string" && obj.frequency.trim()
          ? obj.frequency.trim()
          : null,
      duration:
        typeof obj.duration === "string" && obj.duration.trim()
          ? obj.duration.trim()
          : null,
      morning: normalizeDoseNumber(obj.morning),
      afternoon: normalizeDoseNumber(obj.afternoon),
      night: normalizeDoseNumber(obj.night),
      foodTiming: normalizeFoodTiming(obj.foodTiming),
      classification,
      evidenceQuote:
        typeof obj.evidenceQuote === "string" && obj.evidenceQuote.trim()
          ? obj.evidenceQuote.trim()
          : null,
      segmentId: typeof obj.segmentId === "string" ? obj.segmentId : null,
      speaker: normalizeSpeaker(obj.speaker),
      missingFields: Array.isArray(obj.missingFields)
        ? obj.missingFields.filter((x): x is string => typeof x === "string")
        : [],
      notes: typeof obj.notes === "string" ? obj.notes : null,
      doctorConfirmed: false,
    });
  });

  return result;
}

/**
 * Normalizes raw LLM JSON output into a strict ClinicalEncounter shape
 * before Zod validation, handling common LLM quirks (string items,
 * capitalized speakers, numeric dose strings, duplicate complaints).
 */
export function normalizeRawEncounterJson(raw: unknown): ClinicalEncounter {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const allergies = Array.isArray(obj.allergies)
    ? obj.allergies
        .map((item, idx) => {
          if (typeof item === "string") {
            return {
              id: `alg-${idx + 1}`,
              substance: item.trim(),
              reaction: null,
              evidenceQuote: item.trim(),
              speaker: "unknown" as Speaker,
            };
          }
          if (!item || typeof item !== "object") return null;
          const a = item as Record<string, unknown>;
          if (typeof a.substance !== "string" || !a.substance.trim()) return null;
          return {
            id: typeof a.id === "string" && a.id.trim() ? a.id : `alg-${idx + 1}`,
            substance: a.substance.trim(),
            reaction: typeof a.reaction === "string" && a.reaction.trim() ? a.reaction.trim() : null,
            evidenceQuote:
              typeof a.evidenceQuote === "string" && a.evidenceQuote.trim()
                ? a.evidenceQuote.trim()
                : null,
            segmentId: typeof a.segmentId === "string" ? a.segmentId : null,
            speaker: normalizeSpeaker(a.speaker),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [];

  const warningInstructions = Array.isArray(obj.warningInstructions)
    ? obj.warningInstructions.filter(
        (x): x is string => typeof x === "string" && x.trim().length > 0
      )
    : [];

  const chiefComplaints = normalizeFactList(obj.chiefComplaints, "cc", true);
  const ccLabels = new Set(chiefComplaints.map((c) => c.label.toLowerCase()));
  const symptoms = normalizeFactList(obj.symptoms, "sym", true).filter(
    (s) => !ccLabels.has(s.label.toLowerCase())
  );

  return {
    chiefComplaints,
    symptoms,
    vitals: normalizeFactList(obj.vitals, "vit", true),
    allergies,
    previousMedications: normalizeMedList(
      obj.previousMedications,
      "prior_self_medication",
      "prev"
    ),
    newPrescriptions: normalizeMedList(
      obj.newPrescriptions,
      "new_doctor_order",
      "rx"
    ),
    mentionedMedications: normalizeMedList(
      obj.mentionedMedications,
      "mentioned_only",
      "ment"
    ),
    investigations: normalizeFactList(obj.investigations, "inv", true),
    followUp: normalizeFactList(obj.followUp, "fu", true),
    warningInstructions,
  };
}
