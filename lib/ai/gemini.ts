import { buildExtractionPrompt } from "./extraction-prompt";
import {
  ClinicalEncounterSchema,
  type ClinicalEncounter,
  type InputMode,
} from "./extraction-schema";
import { normalizeRawEncounterJson } from "./normalize-encounter";

export interface GeminiExtractionResult {
  encounter: ClinicalEncounter;
  model: string;
}

export async function extractWithGemini(
  transcript: string,
  inputMode: InputMode = "paste"
): Promise<GeminiExtractionResult> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("GOOGLE_API_KEY is not configured on the server.");
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const thinkingLevel = process.env.GEMINI_THINKING_LEVEL || "LOW";
  const prompt = buildExtractionPrompt(transcript, inputMode);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
      thinkingConfig: {
        thinkingLevel,
      },
    },
  };

  let response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  // Fallback without thinkingConfig if model variant rejects thinkingConfig
  if (!response.ok && response.status === 400) {
    const fallbackBody = {
      contents: body.contents,
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    };
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fallbackBody),
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown Gemini error");
    throw new Error(`Gemini extraction failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new Error("Gemini returned invalid JSON.");
  }

  const normalized = normalizeRawEncounterJson(parsedJson);
  const validated = ClinicalEncounterSchema.safeParse(normalized);
  if (!validated.success) {
    throw new Error(
      `Extracted JSON failed schema validation: ${validated.error.issues[0]?.message ?? "invalid schema"}`
    );
  }

  return {
    encounter: validated.data,
    model,
  };
}
