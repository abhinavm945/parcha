/**
 * Deterministic normalization utilities for Indian drug brand names,
 * active ingredients (salts), and allergy substances.
 */

export function normalizeText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s+./-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes a brand or salt string for dictionary lookup by removing
 * punctuation, hyphens, and common dosage-form prefixes.
 */
export function normalizeDrugToken(value: string | null | undefined): string {
  const base = normalizeText(value);
  if (!base) return "";
  return base
    .replace(/^(tab|tablet|cap|capsule|syp|syrup|inj|injection|drop|drops)\s+/i, "")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Strips trailing numeric strength tokens (e.g. "dolo 650" -> "dolo",
 * "augmentin 625" -> "augmentin") for base brand matching when needed.
 */
export function stripStrengthSuffix(token: string): string {
  return token
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|g|gm|ml|iu|%)?\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

const INGREDIENT_SYNONYMS: Record<string, string> = {
  acetaminophen: "paracetamol",
  pcm: "paracetamol",
  paracetamol: "paracetamol",
  amoxycillin: "amoxicillin",
  amoxicillin: "amoxicillin",
  "clavulanic acid": "clavulanic acid",
  clavulanate: "clavulanic acid",
  "potassium clavulanate": "clavulanic acid",
  azithromycin: "azithromycin",
  ibuprofen: "ibuprofen",
  pantoprazole: "pantoprazole",
  domperidone: "domperidone",
  montelukast: "montelukast",
  levocetirizine: "levocetirizine",
  telmisartan: "telmisartan",
  metformin: "metformin",
  calcium: "calcium",
  "vitamin d3": "cholecalciferol",
  cholecalciferol: "cholecalciferol",
};

export function normalizeIngredient(ingredient: string): string {
  const cleaned = normalizeText(ingredient);
  return INGREDIENT_SYNONYMS[cleaned] ?? cleaned;
}
