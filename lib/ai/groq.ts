import { buildExtractionPrompt } from "./extraction-prompt";
import {
  ClinicalEncounterSchema,
  type ClinicalEncounter,
  type InputMode,
  type TranscriptSegment,
} from "./extraction-schema";
import { normalizeRawEncounterJson } from "./normalize-encounter";

const INDIAN_OPD_VOCAB_PROMPT =
  "Transcribe in Roman script Hinglish and English only (never Devanagari). Example: Subah se 101 bukhar hai, gale mein kharash, Dolo 650, Azithral, Augmentin 625, Pan-D, Combiflam, Telma, Glycomet, antibiotic time se kha lena, nebulizer, OD, BD, TDS, SOS, AC, PC.";

export interface GroqTranscriptionResult {
  transcript: string;
  segments: TranscriptSegment[];
  model: string;
  language?: string;
  durationSeconds?: number;
}

interface GroqVerboseSegment {
  id?: number;
  start?: number;
  end?: number;
  text?: string;
}

interface GroqVerboseResponse {
  text?: string;
  language?: string;
  duration?: number;
  segments?: GroqVerboseSegment[];
}

export async function transcribeWithGroq(
  audioFile: File,
  options?: { language?: string; model?: string }
): Promise<GroqTranscriptionResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured on the server.");
  }

  // Enforce Vercel 4.5 MB request body ceiling with safety margin
  const maxBytes = 4.2 * 1024 * 1024;
  if (audioFile.size > maxBytes) {
    throw new Error(
      "Audio file exceeds the 4.2 MB prototype limit. Please record a shorter clip."
    );
  }

  const model = options?.model || process.env.WHISPER_MODEL || "whisper-large-v3-turbo";

  const formData = new FormData();
  formData.append("file", audioFile, audioFile.name || "recording.webm");
  formData.append("model", model);
  formData.append("response_format", "verbose_json");
  formData.append("timestamp_granularities[]", "segment");
  formData.append("prompt", INDIAN_OPD_VOCAB_PROMPT);
  if (options?.language) {
    formData.append("language", options.language);
  }

  const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown Groq error");
    throw new Error(`Groq transcription failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as GroqVerboseResponse;
  const transcript = (data.text ?? "").trim();
  const segments: TranscriptSegment[] = (data.segments ?? [])
    .filter((s) => Boolean(s.text?.trim()))
    .map((s, index) => ({
      id: `seg-${s.id ?? index + 1}`,
      start: typeof s.start === "number" ? s.start : 0,
      end: typeof s.end === "number" ? s.end : 0,
      text: (s.text ?? "").trim(),
      speaker: "unknown",
    }));

  if (segments.length === 0 && transcript) {
    segments.push({
      id: "seg-1",
      start: 0,
      end: data.duration ?? 0,
      text: transcript,
      speaker: "unknown",
    });
  }

  // If Whisper emitted Devanagari Hindi script, transliterate into Roman-script Hinglish
  const hasDevanagari = /[\u0900-\u097F]/.test(transcript);
  if (hasDevanagari) {
    const romanized = await romanizeSegmentsToHinglish(segments, apiKey);
    if (romanized) {
      return {
        transcript: romanized.map((s) => s.text).join(" "),
        segments: romanized,
        model: `${model} + Hinglish Romanizer`,
        language: data.language,
        durationSeconds: data.duration,
      };
    }
  }

  return {
    transcript,
    segments,
    model,
    language: data.language,
    durationSeconds: data.duration,
  };
}

async function romanizeSegmentsToHinglish(
  segments: TranscriptSegment[],
  apiKey: string
): Promise<TranscriptSegment[] | null> {
  try {
    const model = process.env.GROQ_LLM_MODEL || "openai/gpt-oss-120b";
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: `Convert these Hindi/Devanagari OPD transcript segments into natural Roman-script Hinglish (e.g. "बुखार है" -> "bukhar hai", "अंटेवाटिक" -> "antibiotic", "लो फीवर" -> "low fever").
STRICT RULES:
- Preserve the exact meaning and every segment id.
- NEVER add new medical facts, strengths, durations, or medicines that were not spoken.
- Return JSON: { "segments": [{ "id": "seg-1", "text": "romanized text", "speaker": "doctor|patient|attendant|unknown" }] }

SEGMENTS:
${JSON.stringify(segments.map((s) => ({ id: s.id, text: s.text })))}`,
          },
        ],
      }),
    });

    if (!response.ok) return null;
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      segments?: Array<{ id: string; text: string; speaker?: TranscriptSegment["speaker"] }>;
    };
    if (!Array.isArray(parsed.segments) || parsed.segments.length === 0) return null;

    const map = new Map(parsed.segments.map((s) => [s.id, s]));
    return segments.map((orig) => {
      const updated = map.get(orig.id);
      return {
        ...orig,
        text: updated?.text?.trim() || orig.text,
        speaker: updated?.speaker || orig.speaker || "unknown",
      };
    });
  } catch {
    return null;
  }
}

export async function extractWithGroqFallback(
  transcript: string,
  inputMode: InputMode = "paste"
): Promise<{ encounter: ClinicalEncounter; model: string }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured on the server.");
  }

  const model = process.env.GROQ_LLM_MODEL || "openai/gpt-oss-120b";
  const prompt = buildExtractionPrompt(transcript, inputMode);

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown Groq LLM error");
    throw new Error(`Groq extraction failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error("Groq returned an empty extraction response.");
  }

  const parsedJson = JSON.parse(rawText) as unknown;
  const normalized = normalizeRawEncounterJson(parsedJson);
  const validated = ClinicalEncounterSchema.safeParse(normalized);
  if (!validated.success) {
    throw new Error(
      `Groq extracted JSON failed schema validation: ${validated.error.issues[0]?.message ?? "invalid schema"}`
    );
  }

  return {
    encounter: validated.data,
    model: `${model} (Groq fallback)`,
  };
}
