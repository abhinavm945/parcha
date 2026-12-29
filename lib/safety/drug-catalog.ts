import { normalizeDrugToken, normalizeIngredient, stripStrengthSuffix } from "./normalize";

export interface DrugFormulation {
  ingredients: string[];
  strength: string | null;
  dosageForm: string | null;
}

export interface DrugEntry {
  id: string;
  brand: string;
  aliases: string[];
  formulations: DrugFormulation[];
  verified: boolean;
  source: string | null;
  verifiedAt: string | null;
}

/**
 * Curated Indian OPD brand-to-salt dictionary.
 * Each entry tracks its verification source and date.
 * Note: Brand match alone never auto-fills an unspoken strength.
 */
export const DRUG_CATALOG: DrugEntry[] = [
  {
    id: "dolo-650",
    brand: "Dolo 650",
    aliases: ["dolo", "dolo-650", "dolo 650mg"],
    formulations: [
      {
        ingredients: ["Paracetamol"],
        strength: "650 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Micro Labs product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "combiflam",
    brand: "Combiflam",
    aliases: ["combiflam", "combiflam tablet"],
    formulations: [
      {
        ingredients: ["Ibuprofen", "Paracetamol"],
        strength: "400 mg + 325 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Sanofi India product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "augmentin-625",
    brand: "Augmentin 625",
    aliases: ["augmentin", "augmentin 625", "augmentin 625 duo", "augmentin duo"],
    formulations: [
      {
        ingredients: ["Amoxicillin", "Clavulanic Acid"],
        strength: "500 mg + 125 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "GSK India product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "azithral",
    brand: "Azithral",
    aliases: ["azithral", "azithral 500", "azithral 250", "azee"],
    formulations: [
      {
        ingredients: ["Azithromycin"],
        strength: "500 mg",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Azithromycin"],
        strength: "250 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Alembic Pharmaceuticals product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "pan-d",
    brand: "Pan-D",
    aliases: ["pan d", "pan-d", "pand", "pan d capsule"],
    formulations: [
      {
        ingredients: ["Pantoprazole", "Domperidone"],
        strength: "40 mg + 30 mg",
        dosageForm: "Capsule SR",
      },
    ],
    verified: true,
    source: "Alkem Laboratories product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "montair-lc",
    brand: "Montair-LC",
    aliases: ["montair lc", "montair-lc", "montair", "montek lc"],
    formulations: [
      {
        ingredients: ["Montelukast", "Levocetirizine"],
        strength: "10 mg + 5 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Cipla product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "telma",
    brand: "Telma",
    aliases: ["telma", "telma 20", "telma 40", "telma 80"],
    formulations: [
      {
        ingredients: ["Telmisartan"],
        strength: "20 mg",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Telmisartan"],
        strength: "40 mg",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Telmisartan"],
        strength: "80 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Glenmark Pharmaceuticals product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "glycomet",
    brand: "Glycomet",
    aliases: ["glycomet", "glycomet 500", "glycomet sr 500", "glycomet 850", "glycomet 1000"],
    formulations: [
      {
        ingredients: ["Metformin"],
        strength: "500 mg",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Metformin"],
        strength: "850 mg",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Metformin"],
        strength: "1000 mg",
        dosageForm: "Tablet SR",
      },
    ],
    verified: true,
    source: "USV Private Limited product labelling / CDSCO",
    verifiedAt: "2026-12-29",
  },
  {
    id: "crocin",
    brand: "Crocin",
    aliases: ["crocin", "crocin 500", "crocin 650", "crocin advance"],
    formulations: [
      {
        ingredients: ["Paracetamol"],
        strength: "500 mg",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Paracetamol"],
        strength: "650 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Haleon / GSK Consumer product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "shelcal",
    brand: "Shelcal",
    aliases: ["shelcal", "shelcal 500", "shelcal hd"],
    formulations: [
      {
        ingredients: ["Calcium", "Cholecalciferol"],
        strength: "500 mg + 250 IU",
        dosageForm: "Tablet",
      },
      {
        ingredients: ["Calcium", "Cholecalciferol"],
        strength: "500 mg + 500 IU",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Torrent Pharmaceuticals product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "calpol",
    brand: "Calpol",
    aliases: ["calpol", "calpol 500", "calpol 650"],
    formulations: [
      { ingredients: ["Paracetamol"], strength: "500 mg", dosageForm: "Tablet" },
      { ingredients: ["Paracetamol"], strength: "650 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "GSK India product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "clavam",
    brand: "Clavam",
    aliases: ["clavam", "clavam 625", "moxikind cv", "moxikind-cv"],
    formulations: [
      {
        ingredients: ["Amoxicillin", "Clavulanic Acid"],
        strength: "500 mg + 125 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Alkem / Mankind product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "zerodol-p",
    brand: "Zerodol-P",
    aliases: ["zerodol p", "zerodol-p", "hifenac p"],
    formulations: [
      {
        ingredients: ["Aceclofenac", "Paracetamol"],
        strength: "100 mg + 325 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Ipca Laboratories product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "zerodol-sp",
    brand: "Zerodol-SP",
    aliases: ["zerodol sp", "zerodol-sp"],
    formulations: [
      {
        ingredients: ["Aceclofenac", "Paracetamol", "Serratiopeptidase"],
        strength: "100 mg + 325 mg + 15 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Ipca Laboratories product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "pantocid",
    brand: "Pantocid",
    aliases: ["pantocid", "pantocid 40", "pan 40", "pan-40"],
    formulations: [
      { ingredients: ["Pantoprazole"], strength: "40 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Sun Pharma / Alkem product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "omez",
    brand: "Omez",
    aliases: ["omez", "omez 20", "omez d"],
    formulations: [
      { ingredients: ["Omeprazole"], strength: "20 mg", dosageForm: "Capsule" },
    ],
    verified: true,
    source: "Dr. Reddy's product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "ondem",
    brand: "Ondem",
    aliases: ["ondem", "ondem 4", "emeset"],
    formulations: [
      { ingredients: ["Ondansetron"], strength: "4 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Alkem Laboratories product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "allegra",
    brand: "Allegra",
    aliases: ["allegra", "allegra 120", "allegra 180"],
    formulations: [
      { ingredients: ["Fexofenadine"], strength: "120 mg", dosageForm: "Tablet" },
      { ingredients: ["Fexofenadine"], strength: "180 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Sanofi India product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "okacet",
    brand: "Okacet",
    aliases: ["okacet", "cetzine", "cetirizine"],
    formulations: [
      { ingredients: ["Cetirizine"], strength: "10 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Cipla / Dr. Reddy's product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "cifran",
    brand: "Cifran",
    aliases: ["cifran", "cifran 500", "ciplox"],
    formulations: [
      { ingredients: ["Ciprofloxacin"], strength: "500 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Sun Pharma / Cipla product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "oflox",
    brand: "Oflox",
    aliases: ["oflox", "oflox 200", "zanocin"],
    formulations: [
      { ingredients: ["Ofloxacin"], strength: "200 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Cipla product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "taxim-o",
    brand: "Taxim-O",
    aliases: ["taxim o", "taxim-o", "cefixime", "zifi"],
    formulations: [
      { ingredients: ["Cefixime"], strength: "200 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Alkem / FDC product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "metrogyl",
    brand: "Metrogyl",
    aliases: ["metrogyl", "metrogyl 400", "flagyl"],
    formulations: [
      { ingredients: ["Metronidazole"], strength: "400 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "JB Chemicals product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "meftal-spas",
    brand: "Meftal-Spas",
    aliases: ["meftal spas", "meftal-spas"],
    formulations: [
      {
        ingredients: ["Mefenamic Acid", "Dicyclomine"],
        strength: "250 mg + 10 mg",
        dosageForm: "Tablet",
      },
    ],
    verified: true,
    source: "Blue Cross Laboratories product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "amlong",
    brand: "Amlong",
    aliases: ["amlong", "amlong 5", "amlodipine", "stamlo"],
    formulations: [
      { ingredients: ["Amlodipine"], strength: "5 mg", dosageForm: "Tablet" },
      { ingredients: ["Amlodipine"], strength: "2.5 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Micro Labs product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "ecosprin",
    brand: "Ecosprin",
    aliases: ["ecosprin", "ecosprin 75", "ecosprin 150", "aspirin"],
    formulations: [
      { ingredients: ["Aspirin"], strength: "75 mg", dosageForm: "Tablet" },
      { ingredients: ["Aspirin"], strength: "150 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "USV product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "atorva",
    brand: "Atorva",
    aliases: ["atorva", "atorva 10", "atorva 20", "atorvastatin"],
    formulations: [
      { ingredients: ["Atorvastatin"], strength: "10 mg", dosageForm: "Tablet" },
      { ingredients: ["Atorvastatin"], strength: "20 mg", dosageForm: "Tablet" },
    ],
    verified: true,
    source: "Zydus Cadila product labelling",
    verifiedAt: "2026-12-29",
  },
  {
    id: "ascoril",
    brand: "Ascoril",
    aliases: ["ascoril", "ascoril ls", "ascoril d"],
    formulations: [
      {
        ingredients: ["Ambroxol", "Levosalbutamol", "Guaifenesin"],
        strength: "30 mg + 1 mg + 50 mg / 5 ml",
        dosageForm: "Syrup",
      },
    ],
    verified: true,
    source: "Glenmark Pharmaceuticals product labelling",
    verifiedAt: "2026-12-29",
  },
];

/**
 * Looks up a brand name in the curated Indian drug catalog.
 * Returns the matched DrugEntry or null if unknown.
 */
export function lookupDrugByBrand(brand: string | null | undefined): DrugEntry | null {
  const token = normalizeDrugToken(brand);
  if (!token) return null;

  // 1. Exact brand or alias match
  for (const entry of DRUG_CATALOG) {
    if (normalizeDrugToken(entry.brand) === token) {
      return entry;
    }
    if (entry.aliases.some((alias) => normalizeDrugToken(alias) === token)) {
      return entry;
    }
  }

  // 2. Match after stripping numeric strength suffix (e.g. "Azithral 500" -> "azithral")
  const baseToken = stripStrengthSuffix(token);
  if (baseToken && baseToken !== token) {
    for (const entry of DRUG_CATALOG) {
      if (normalizeDrugToken(entry.brand) === baseToken) {
        return entry;
      }
      if (entry.aliases.some((alias) => normalizeDrugToken(alias) === baseToken)) {
        return entry;
      }
    }
  }

  return null;
}

/**
 * Returns the deduplicated canonical active ingredients for a catalog entry.
 */
export function getCatalogIngredients(entry: DrugEntry): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const formulation of entry.formulations) {
    for (const ing of formulation.ingredients) {
      const canonical = normalizeIngredient(ing);
      if (!seen.has(canonical)) {
        seen.add(canonical);
        result.push(ing);
      }
    }
  }
  return result;
}
