"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, Subtitles } from "lucide-react";
import type { TranscriptSegmentDTO } from "./types";

function clock(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatTranscript(
  segments: TranscriptSegmentDTO[],
  jobTitle?: string,
) {
  const header = jobTitle
    ? `Interview transcript — ${jobTitle}\n${"=".repeat(40)}\n\n`
    : "";
  const body = segments
    .slice()
    .sort((a, b) => a.startMs - b.startMs)
    .map(
      (s) =>
        `[${clock(s.startMs)}] ${s.speakerRole === "HR" ? "Interviewer" : "Candidate"}: ${s.text}`,
    )
    .join("\n");
  return header + body + "\n";
}

export function downloadTranscript(
  segments: TranscriptSegmentDTO[],
  jobTitle?: string,
) {
  const text = formatTranscript(segments, jobTitle);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safe = (jobTitle ?? "interview").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  a.download = `transcript-${safe}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Netflix-Style Live Subtitle Overlay Component
 *
 * Renders high-legibility captions on a clean white background
 * that automatically disappear exactly 3 seconds after speech.
 */
export function TranscriptFeed({
  sessionId,
  initial,
  pollMs = 1500,
  onClose,
}: {
  sessionId: string;
  initial: TranscriptSegmentDTO[];
  jobTitle?: string;
  pollMs?: number;
  onClose?: () => void;
}) {
  const [, setSegments] = useState<TranscriptSegmentDTO[]>(initial);
  const [latestSegment, setLatestSegment] = useState<TranscriptSegmentDTO | null>(null);
  const [showPopup, setShowPopup] = useState<boolean>(false);
  const [justEnabled, setJustEnabled] = useState<boolean>(true);

  const hideTimerRef = useRef<NodeJS.Timeout | null>(null);
  const initialBadgeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastShownKeyRef = useRef<string>(
    initial.length > 0
      ? (initial[initial.length - 1].id || `${initial[initial.length - 1].startMs}-${initial[initial.length - 1].text}`)
      : ""
  );

  const showSubtitle = useCallback((segment: TranscriptSegmentDTO) => {
    setLatestSegment(segment);
    setShowPopup(true);
    setJustEnabled(false);

    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = setTimeout(() => {
      setShowPopup(false);
      hideTimerRef.current = null;
    }, 3000); // Disappears in exactly 3 seconds
  }, []);

  // Initial 2s "Subtitles Active" indicator on first enable
  useEffect(() => {
    initialBadgeTimerRef.current = setTimeout(() => {
      setJustEnabled(false);
      initialBadgeTimerRef.current = null;
    }, 2000);

    return () => {
      if (initialBadgeTimerRef.current) clearTimeout(initialBadgeTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Poll transcript endpoint for live segments without resetting the 3s hide timer
  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        const res = await fetch(`/api/sessions/${sessionId}/transcript`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();

        if (active && Array.isArray(data.segments) && data.segments.length > 0) {
          const newSegs: TranscriptSegmentDTO[] = data.segments;
          setSegments(newSegs);

          const sorted = newSegs.slice().sort((a, b) => a.startMs - b.startMs);
          const newest = sorted[sorted.length - 1];
          const segmentKey = newest.id || `${newest.startMs}-${newest.text}`;

          // Only trigger a new 3-second popup when a truly new segment appears
          if (segmentKey !== lastShownKeyRef.current) {
            lastShownKeyRef.current = segmentKey;
            showSubtitle(newest);
          }
        }
      } catch {
        /* ignore network errors during poll */
      }
    }

    poll();
    const interval = setInterval(poll, pollMs);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [sessionId, pollMs, showSubtitle]);

  // If nothing to display, stay transparent and unobtrusive
  if (!showPopup && !justEnabled) {
    return null;
  }

  return (
    <div className="flex flex-col items-center justify-center w-full select-none pointer-events-none transition-all duration-300 animate-in fade-in zoom-in-95">
      {justEnabled && !showPopup ? (
        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/95 text-slate-800 text-xs font-semibold shadow-2xl border border-slate-200/90 backdrop-blur-md">
          <Subtitles className="h-3.5 w-3.5 text-brand-600" />
          <span>Subtitles Active (English)</span>
        </div>
      ) : showPopup && latestSegment ? (
        <div className="relative group max-w-2xl px-4 py-2 sm:px-6 sm:py-2.5 rounded-xl bg-white/95 text-slate-900 text-center shadow-2xl border border-slate-200/90 backdrop-blur-md pointer-events-auto transition-all duration-200">
          <p className="text-sm sm:text-base md:text-lg font-medium leading-relaxed tracking-wide text-slate-900">
            <span
              className={`font-bold mr-2 ${
                latestSegment.speakerRole === "HR"
                  ? "text-brand-600"
                  : "text-emerald-600"
              }`}
            >
              [{latestSegment.speakerRole === "HR" ? "Interviewer" : "Candidate"}]:
            </span>
            <span className="text-slate-800 font-semibold">{latestSegment.text}</span>
          </p>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="absolute -top-2.5 -right-2.5 h-6 w-6 rounded-full bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity border border-slate-200 shadow-md cursor-pointer"
              title="Turn off subtitles"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
