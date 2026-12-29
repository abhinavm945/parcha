"use client";

import type { Speaker, TranscriptSegment } from "@/lib/ai/extraction-schema";
import { formatTimestamp } from "@/lib/utils/formatting";
import { MessageSquareQuote } from "lucide-react";

interface TranscriptViewerProps {
  transcript: string;
  segments: TranscriptSegment[];
  highlightedSegmentId: string | null;
  highlightedQuote: string | null;
  onUpdateSegmentSpeaker?: (segmentId: string, speaker: Speaker) => void;
}

const SPEAKER_STYLES: Record<Speaker, string> = {
  patient: "bg-sky-500/10 text-sky-800 ring-sky-500/25",
  doctor: "bg-teal-500/10 text-teal-800 ring-teal-500/25",
  attendant: "bg-violet-500/10 text-violet-800 ring-violet-500/25",
  unknown: "bg-slate-500/10 text-slate-600 ring-slate-400/25",
};

export function TranscriptViewer({
  transcript,
  segments,
  highlightedSegmentId,
  highlightedQuote,
  onUpdateSegmentSpeaker,
}: TranscriptViewerProps) {
  if (!transcript.trim()) {
    return (
      <div className="glass-card rounded-2xl border-dashed p-6 text-center text-xs text-slate-500">
        Record audio, paste a Hinglish consultation, or select one of the 3 Demo Scenarios above to view timestamped evidence segments.
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-2xl p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <MessageSquareQuote className="h-3.5 w-3.5 text-teal-600" />
          Transcript &amp; Evidence Grounding
        </span>
        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200/70">
          {segments.length > 0 ? `${segments.length} segments` : "Plain text"}
        </span>
      </div>

      {segments.length > 0 ? (
        <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
          {segments.map((seg) => {
            const isHighlighted =
              (highlightedSegmentId && seg.id === highlightedSegmentId) ||
              (highlightedQuote &&
                seg.text.toLowerCase().includes(highlightedQuote.toLowerCase()));
            const speaker = seg.speaker ?? "unknown";

            return (
              <div
                key={seg.id}
                id={`transcript-${seg.id}`}
                className={`rounded-xl p-2.5 text-xs transition-all ${
                  isHighlighted
                    ? "border border-amber-400/80 bg-amber-50/90 ring-2 ring-amber-300/60 shadow-sm"
                    : "glass-card"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-slate-400">
                      {formatTimestamp(seg.start)}–{formatTimestamp(seg.end)}
                    </span>
                    {onUpdateSegmentSpeaker ? (
                      <select
                        aria-label="Speaker attribution"
                        value={speaker}
                        onChange={(e) =>
                          onUpdateSegmentSpeaker(seg.id, e.target.value as Speaker)
                        }
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ring-1 backdrop-blur-sm ${SPEAKER_STYLES[speaker]}`}
                      >
                        <option value="patient">patient</option>
                        <option value="doctor">doctor</option>
                        <option value="attendant">attendant</option>
                        <option value="unknown">speaker ?</option>
                      </select>
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ring-1 ${SPEAKER_STYLES[speaker]}`}
                      >
                        {speaker}
                      </span>
                    )}
                  </div>
                  {isHighlighted && (
                    <span className="rounded-full bg-amber-200/90 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      Evidence Match
                    </span>
                  )}
                </div>
                <p className="leading-relaxed text-slate-800">{seg.text}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card max-h-[300px] overflow-y-auto whitespace-pre-wrap rounded-xl p-3 text-xs leading-relaxed text-slate-800">
          {transcript}
        </div>
      )}
    </div>
  );
}
