"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquare, Download, Copy, Check, Radio } from "lucide-react";
import type { TranscriptSegmentDTO } from "./types";
import { downloadTranscript } from "./TranscriptFeed";

function clock(ms: number) {
  const total = Math.floor(Math.abs(ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function LiveTranscriptSidebar({
  sessionId,
  initial,
  jobTitle,
  pollMs = 2500,
}: {
  sessionId: string;
  initial: TranscriptSegmentDTO[];
  jobTitle?: string;
  pollMs?: number;
}) {
  const [segments, setSegments] = useState<TranscriptSegmentDTO[]>(initial);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isScrolledNearBottomRef = useRef(true);

  // Poll transcript endpoint for live segments
  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const res = await fetch(`/api/sessions/${sessionId}/transcript`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.segments)) {
          setSegments(data.segments);
        }
      } catch {
        /* ignore transient polling errors */
      }
    }

    poll();
    const interval = setInterval(poll, pollMs);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [sessionId, pollMs]);

  // Keep track of scroll position
  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    isScrolledNearBottomRef.current = scrollHeight - (scrollTop + clientHeight) < 80;
  };

  // Auto-scroll to bottom as new segments arrive if user is already near bottom
  useEffect(() => {
    if (isScrolledNearBottomRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [segments]);

  // Copy full transcript text
  const handleCopy = async () => {
    if (segments.length === 0) return;
    const text = segments
      .slice()
      .sort((a, b) => a.startMs - b.startMs)
      .map(
        (s) =>
          `[${clock(s.startMs)}] ${
            s.speakerRole === "HR" ? "Interviewer" : "Candidate"
          }: ${s.text}`
      )
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const sortedSegments = segments.slice().sort((a, b) => a.startMs - b.startMs);

  return (
    <div className="flex h-full max-h-full w-full flex-col min-h-0 bg-white dark:bg-slate-900 select-text">
      {/* Action Sub-header */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-900/60 shrink-0">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Live Stream
          </span>
          <span className="rounded-full bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-400 tabular-nums">
            {segments.length} {segments.length === 1 ? "line" : "lines"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            disabled={segments.length === 0}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
            title="Copy full transcript"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                <span className="text-emerald-500">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>

          {/* Download TXT Button */}
          <button
            type="button"
            onClick={() => downloadTranscript(segments, jobTitle)}
            disabled={segments.length === 0}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
            title="Download transcript (.txt)"
          >
            <Download className="h-3 w-3" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Transcript Scrollable Log */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 max-h-full overflow-y-auto p-3 space-y-3"
      >
        {sortedSegments.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 text-slate-400 dark:text-slate-500">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800/80 mb-3 text-slate-400 dark:text-slate-400">
              <Radio className="h-6 w-6 animate-pulse text-brand-500" />
            </div>
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Listening for Live Speech…
            </h4>
            <p className="mt-1 text-[11px] leading-relaxed max-w-[240px]">
              Spoken words from interviewer and candidate will transcribe automatically here.
            </p>
          </div>
        ) : (
          sortedSegments.map((seg) => {
            const isHR = seg.speakerRole === "HR";
            return (
              <div
                key={seg.id}
                className="group rounded-xl p-2.5 transition-colors bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 border border-slate-100 dark:border-slate-800/80"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        isHR
                          ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/20"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                      }`}
                    >
                      {isHR ? "Interviewer" : "Candidate"}
                    </span>
                    {seg.speakerName && (
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[140px]">
                        {seg.speakerName}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {clock(seg.startMs)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 select-text break-words">
                  {seg.text}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
