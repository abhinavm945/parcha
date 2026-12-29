import { z } from "zod";

export const SourceStatusSchema = z.enum(["explicit", "uncertain", "missing"]);
export type SourceStatus = z.infer<typeof SourceStatusSchema>;

export const SpeakerSchema = z.enum(["patient", "doctor", "attendant", "unknown"]);
export type Speaker = z.infer<typeof SpeakerSchema>;

export const EvidenceStatusSchema = z.enum(["verified", "unverified", "rejected"]);
export type EvidenceStatus = z.infer<typeof EvidenceStatusSchema>;

export const FoodTimingSchema = z.enum(["AC", "PC", "ANY"]).nullable();
export type FoodTiming = z.infer<typeof FoodTimingSchema>;

export const MedicationClassificationSchema = z.enum([
  "prior_self_medication",
  "new_doctor_order",
  "mentioned_only",
]);
export type MedicationClassification = z.infer<typeof MedicationClassificationSchema>;

export const ClinicalFactSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.union([z.string(), z.number()]).nullable(),
  evidenceQuote: z.string().nullable(),
  segmentId: z.string().nullable().optional(),
  sourceStatus: SourceStatusSchema,
  speaker: SpeakerSchema,
  negated: z.boolean().optional().default(false),
  familyHistory: z.boolean().optional().default(false),
  evidenceStatus: EvidenceStatusSchema.optional(),
});
export type ClinicalFact = z.infer<typeof ClinicalFactSchema>;

export const AllergyRecordSchema = z.object({
  id: z.string(),
  substance: z.string(),
  reaction: z.string().nullable(),
  evidenceQuote: z.string().nullable(),
  segmentId: z.string().nullable().optional(),
  speaker: SpeakerSchema.optional().default("unknown"),
  evidenceStatus: EvidenceStatusSchema.optional(),
});
export type AllergyRecord = z.infer<typeof AllergyRecordSchema>;

export const MedicationOrderSchema = z.object({
  id: z.string(),
  brand: z.string().nullable(),
  ingredients: z.array(z.string()),
  strength: z.string().nullable(),
  dosage: z.string().nullable(),
  route: z.string().nullable(),
  frequency: z.string().nullable(),
  duration: z.string().nullable(),
  morning: z.number().nullable(),
  afternoon: z.number().nullable(),
  night: z.number().nullable(),
  foodTiming: FoodTimingSchema,
  classification: MedicationClassificationSchema,
  evidenceQuote: z.string().nullable(),
  segmentId: z.string().nullable().optional(),
  speaker: SpeakerSchema.optional().default("unknown"),
  missingFields: z.array(z.string()),
  catalogMatched: z.boolean().optional(),
  catalogId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  doctorConfirmed: z.boolean().optional().default(false),
});
export type MedicationOrder = z.infer<typeof MedicationOrderSchema>;

export const ClinicalEncounterSchema = z.object({
  chiefComplaints: z.array(ClinicalFactSchema),
  symptoms: z.array(ClinicalFactSchema),
  vitals: z.array(ClinicalFactSchema),
  allergies: z.array(AllergyRecordSchema),
  previousMedications: z.array(MedicationOrderSchema),
  newPrescriptions: z.array(MedicationOrderSchema),
  mentionedMedications: z.array(MedicationOrderSchema).optional().default([]),
  investigations: z.array(ClinicalFactSchema),
  followUp: z.array(ClinicalFactSchema),
  warningInstructions: z.array(z.string()).optional().default([]),
});
export type ClinicalEncounter = z.infer<typeof ClinicalEncounterSchema>;

export interface TranscriptSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  speaker?: Speaker;
}

export interface SafetyAlert {
  code: string;
  severity: "blocker" | "warning";
  title: string;
  explanation: string;
  affectedMedicationIds: string[];
  resolved: boolean;
  resolutionNote?: string;
}

export interface SafetyResult {
  blockers: SafetyAlert[];
  warnings: SafetyAlert[];
  missingFields: { medicationId: string; label: string; fields: string[] }[];
  requiresDoctorApproval: boolean;
  canApprove: boolean;
}

export interface ClinicProtocol {
  id: string;
  name: string;
  description?: string;
  medications: MedicationOrder[];
  defaultInvestigations: string[];
  followUpTemplate: string | null;
  warningInstructions?: string[];
  updatedAt: string;
}

export type InputMode = "mic" | "paste" | "shorthand" | "demo";
