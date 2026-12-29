import { NextResponse } from "next/server";
import { transcribeWithGroq } from "@/lib/ai/groq";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const TRANSCRIBE_RATE_LIMIT = {
  bucketKey: "transcribe",
  maxPerIp: 10,
  ipWindowMs: 10 * 60 * 1000, // 10 min
  maxGlobal: 40,
  globalWindowMs: 24 * 60 * 60 * 1000, // 24 hours
};

async function transcribeWithGeminiFallback(audioFile: File) {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("Neither GROQ_API_KEY nor GOOGLE_API_KEY is configured.");
  }
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const bytes = await audioFile.arrayBuffer();
  const base64Audio = Buffer.from(bytes).toString("base64");
  const mimeType = audioFile.type || "audio/webm";

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: "Transcribe this Indian OPD consultation verbatim in Roman script (Hinglish/English). Preserve all drug brand names, numbers, and clinical terms accurately. Return only the plain transcript text.",
            },
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini audio transcription failed (${res.status})`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const transcript = (json.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim();

  return {
    transcript,
    segments: transcript
      ? [{ id: "seg-1", start: 0, end: 0, text: transcript, speaker: "unknown" as const }]
      : [],
    model: `${model} (multimodal fallback)`,
  };
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, TRANSCRIBE_RATE_LIMIT);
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

    const formData = await request.formData();
    const audio = formData.get("audio");
    const language = formData.get("language");
    const model = formData.get("model");

    if (!(audio instanceof File)) {
      return NextResponse.json(
        { error: "Missing audio file in form data." },
        { status: 400 }
      );
    }

    if (!process.env.GROQ_API_KEY && process.env.GOOGLE_API_KEY) {
      const result = await transcribeWithGeminiFallback(audio);
      return NextResponse.json(result);
    }

    const result = await transcribeWithGroq(audio, {
      language: typeof language === "string" && language.trim() ? language.trim() : undefined,
      model: typeof model === "string" && model.trim() ? model.trim() : undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to transcribe audio.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
