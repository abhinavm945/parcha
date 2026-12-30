"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2, AlertCircle, Volume2, X } from "lucide-react";
import type { TranscriptSegment } from "@/lib/ai/extraction-schema";

interface AudioRecorderProps {
  onTranscriptReady: (payload: {
    transcript: string;
    segments: TranscriptSegment[];
    model: string;
  }) => void;
  onFallbackToPaste: () => void;
}

export function AudioRecorder({
  onTranscriptReady,
  onFallbackToPaste,
}: AudioRecorderProps) {
  const [consentChecked, setConsentChecked] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [whisperModel, setWhisperModel] = useState<
    "whisper-large-v3-turbo" | "whisper-large-v3"
  >("whisper-large-v3-turbo");
  const [error, setError] = useState<string | null>(null);
  const [lastAudioBlob, setLastAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  async function uploadAndTranscribe(blob: Blob) {
    setTranscribing(true);
    setError(null);
    try {
      const formData = new FormData();
      const file = new File([blob], "opd-consultation.webm", {
        type: blob.type || "audio/webm",
      });
      formData.append("audio", file);
      formData.append("model", whisperModel);

      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed.");
      }

      onTranscriptReady({
        transcript: data.transcript,
        segments: data.segments ?? [],
        model: data.model ?? whisperModel,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to transcribe audio."
      );
    } finally {
      setTranscribing(false);
    }
  }

  async function startRecording() {
    setError(null);
    if (!consentChecked) {
      setError("Please confirm synthetic/demo audio consent before recording.");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Microphone capture is not supported in this browser. Please use Paste Transcript."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setLastAudioBlob(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        void uploadAndTranscribe(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecording(true);
      setElapsedSec(0);
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setError(
        "Microphone permission denied or unavailable. You can switch to Paste Transcript."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }

  return (
    <div className="glass-card space-y-3 rounded-xl p-3.5">
      <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
        <input
          type="checkbox"
          checked={consentChecked}
          onChange={(e) => setConsentChecked(e.target.checked)}
          className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
        />
        <span>
          Explicit consent: I confirm this recording is synthetic/demo audio only. Audio is processed temporarily and never persisted.
        </span>
      </label>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={!consentChecked || transcribing}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-700/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {transcribing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
              {transcribing ? "Transcribing..." : "Start OPD Mic"}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex w-full animate-pulse items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-rose-600/30 transition hover:brightness-105 sm:w-auto"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop ({Math.floor(elapsedSec / 60)}:
              {String(elapsedSec % 60).padStart(2, "0")})
            </button>
          )}
        </div>

        <select
          aria-label="Whisper Model"
          value={whisperModel}
          onChange={(e) =>
            setWhisperModel(
              e.target.value as "whisper-large-v3-turbo" | "whisper-large-v3"
            )
          }
          disabled={recording || transcribing}
          className="glass-input w-full rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-700 sm:w-auto"
        >
          <option value="whisper-large-v3-turbo">Groq Whisper Large v3 Turbo</option>
          <option value="whisper-large-v3">Groq Whisper Large v3 (Accuracy)</option>
        </select>
      </div>

      {audioUrl && !recording && (
        <div className="rounded-xl border border-white/80 bg-white/75 p-2.5 backdrop-blur-sm">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800">
              <Volume2 className="h-3.5 w-3.5 text-teal-600" />
              Replay recording (temporary in-memory, not saved)
            </span>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(audioUrl);
                setAudioUrl(null);
                setLastAudioBlob(null);
              }}
              title="Clear temporary recording"
              className="rounded p-0.5 text-slate-400 hover:text-rose-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <audio controls src={audioUrl} className="h-8 w-full" />
        </div>
      )}

      {error && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-rose-200/80 bg-rose-50/85 p-2.5 text-xs text-rose-800 backdrop-blur-sm">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {lastAudioBlob && (
              <button
                type="button"
                onClick={() => void uploadAndTranscribe(lastAudioBlob)}
                className="font-semibold underline hover:text-rose-950"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={onFallbackToPaste}
              className="font-semibold underline hover:text-rose-950"
            >
              Paste instead
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
