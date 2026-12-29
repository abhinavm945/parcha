import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_CASES } from "@/data/demo-cases";
import { extractWithGemini } from "@/lib/ai/gemini";
import { extractWithGroqFallback } from "@/lib/ai/groq";
import type { InputMode, TranscriptSegment } from "@/lib/ai/extraction-schema";
import { validateEncounterEvidence } from "@/lib/evidence/evidence-validator";
import { enforceMedicationFirewall, evaluateSafety } from "@/lib/safety";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const EXTRACT_RATE_LIMIT = {
  bucketKey: "extract",
  maxPerIp: 20,
  ipWindowMs: 10 * 60 * 1000, // 10 min
  maxGlobal: 100,
  globalWindowMs: 24 * 60 * 60 * 1000, // 24 hours
};

const ExtractRequestSchema = z.object({
  transcript: z
    .string()
    .min(1, "Transcript cannot be empty")
    .max(4000, "Transcript exceeds the 4,000-character testing limit."),
  segments: z
    .array(
      z.object({
        id: z.string(),
        start: z.number(),
        end: z.number(),
        text: z.string(),
        speaker: z.enum(["patient", "doctor", "attendant", "unknown"]).optional(),
      })
    )
    .optional()
    .default([]),
  inputMode: z.enum(["mic", "paste", "shorthand", "demo"]).optional().default("paste"),
  demoCaseId: z.string().optional(),
  resolvedAlertCodes: z.array(z.string()).optional().default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ExtractRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload." },
        { status: 400 }
      );
    }

    const { transcript, segments, inputMode, demoCaseId, resolvedAlertCodes } = parsed.data;

    let rawEncounter;
    let sourceModel = "synthetic-demo-fixture";
    let usedFallback = false;

    const demoMatch = demoCaseId
      ? DEMO_CASES.find((d) => d.id === demoCaseId)
      : DEMO_CASES.find((d) => d.transcript.trim() === transcript.trim());

    // Only enforce AI API rate limits when an external LLM call will be made
    if (!(inputMode === "demo" && demoMatch)) {
      const ip = getClientIp(request);
      const rate = checkRateLimit(ip, EXTRACT_RATE_LIMIT);
      if (!rate.allowed) {
        return NextResponse.json(
          { error: rate.reason },
          {
            status: 429,
            headers: {
              "Retry-After": String(rate.retryAfterSeconds),
              "X-RateLimit-Remaining": "0",
            },
          }
        );
      }
    }

    const hasGoogleKey = Boolean(process.env.GOOGLE_API_KEY);
    const hasGroqKey = Boolean(process.env.GROQ_API_KEY);

    if (hasGoogleKey && inputMode !== "demo") {
      try {
        const aiResult = await extractWithGemini(transcript, inputMode as InputMode);
        rawEncounter = aiResult.encounter;
        sourceModel = aiResult.model;
      } catch (aiErr) {
        if (demoMatch) {
          rawEncounter = demoMatch.fallbackEncounter;
          usedFallback = true;
          sourceModel = "synthetic-demo-fallback";
        } else if (hasGroqKey) {
          const groqResult = await extractWithGroqFallback(transcript, inputMode as InputMode);
          rawEncounter = groqResult.encounter;
          sourceModel = groqResult.model;
        } else {
          throw aiErr;
        }
      }
    } else if (demoMatch) {
      rawEncounter = demoMatch.fallbackEncounter;
      usedFallback = true;
      sourceModel = "synthetic-demo-fixture";
    } else if (hasGroqKey) {
      const groqResult = await extractWithGroqFallback(transcript, inputMode as InputMode);
      rawEncounter = groqResult.encounter;
      sourceModel = groqResult.model;
    } else {
      return NextResponse.json(
        {
          error:
            "Neither GOOGLE_API_KEY nor GROQ_API_KEY is configured on the server. Use one of the 3 Demo Cases or add a key in .env.local.",
        },
        { status: 503 }
      );
    }

    // 1. Evidence validation (reject unsupported facts)
    const evidenceResult = validateEncounterEvidence(
      rawEncounter,
      transcript,
      segments as TranscriptSegment[]
    );

    // 2. Medication classification firewall + catalog enrichment
    const firewalledEncounter = enforceMedicationFirewall(evidenceResult.encounter);

    // 3. Deterministic safety engine
    const safety = evaluateSafety(firewalledEncounter, resolvedAlertCodes);

    return NextResponse.json({
      encounter: firewalledEncounter,
      safety,
      evidenceRejectedCount: evidenceResult.rejectedCount,
      evidenceRejectedItems: evidenceResult.rejectedItems,
      model: sourceModel,
      usedFallback,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Clinical extraction failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
