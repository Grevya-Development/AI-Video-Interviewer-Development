"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Search,
  Lock,
  Camera,
  Mic,
  Maximize2,
  Sparkles,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { formatScheduledDateTime } from "@/components/NewSessionForm";

export interface CandidateSessionItem {
  id: string;
  jobTitle: string;
  jobDescription?: string | null;
  status: "DRAFT" | "LIVE" | "ENDED";
  candidateToken: string;
  reportToken?: string;
  scheduledAt: string | Date | null;
  startedAt: string | Date | null;
  endedAt: string | Date | null;
  createdAt: string | Date;
  durationMinutes?: number | null;
  cameraRequirement?: string;
  micRequirement?: string;
  screenShareRequirement?: string;
  fullscreenRequirement?: string;
  requireAdmit?: boolean;
  evaluation?: {
    id: string;
    decision: "HIRE" | "HOLD" | "REJECT";
    overallScore: number;
    candidateFeedback?: string | null;
    strengths?: string[];
    gaps?: string[];
    shareWithCandidate?: boolean;
  } | null;
  _count?: {
    questions: number;
    participants: number;
  };
}

interface CandidateMeetingsListProps {
  sessions: CandidateSessionItem[];
}

export function CandidateMeetingsList({ sessions }: CandidateMeetingsListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"UPCOMING" | "ENDED">("UPCOMING");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const copyJoinLink = (candidateToken: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/join/${candidateToken}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(candidateToken);
    setTimeout(() => {
      setCopiedToken((prev) => (prev === candidateToken ? null : prev));
    }, 2000);
  };

  const categorized = useMemo(() => {
    const upcoming: CandidateSessionItem[] = [];
    const ended: CandidateSessionItem[] = [];

    sessions.forEach((s) => {
      if (s.status === "ENDED") {
        ended.push(s);
      } else {
        upcoming.push(s);
      }
    });

    return { upcoming, ended };
  }, [sessions]);

  const displayedSessions = useMemo(() => {
    const targetList = activeTab === "UPCOMING" ? categorized.upcoming : categorized.ended;
    if (!searchTerm.trim()) return targetList;
    const term = searchTerm.toLowerCase();
    return targetList.filter((s) => s.jobTitle.toLowerCase().includes(term));
  }, [activeTab, categorized, searchTerm]);

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E4DD] dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#02A4EF]" />
            <span>My Interview Assessments</span>
          </h2>
          <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
            Your upcoming scheduled meetings and completed interview evaluations.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex items-center rounded-xl bg-stone-100 dark:bg-slate-800/80 p-1 border border-[#E5E0D8] dark:border-slate-700/60 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("UPCOMING")}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "UPCOMING"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>Scheduled & Upcoming</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                activeTab === "UPCOMING"
                  ? "bg-[#02A4EF]/15 text-[#02A4EF]"
                  : "bg-stone-200 dark:bg-slate-700 text-stone-600 dark:text-slate-400"
              }`}
            >
              {categorized.upcoming.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ENDED")}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "ENDED"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>Ended & Completed</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                activeTab === "ENDED"
                  ? "bg-stone-200 dark:bg-slate-700 text-stone-900 dark:text-white"
                  : "bg-stone-200 dark:bg-slate-700 text-stone-600 dark:text-slate-400"
              }`}
            >
              {categorized.ended.length}
            </span>
          </button>
        </div>
      </div>

      {/* Search Input if sessions exist */}
      {sessions.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 dark:text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by job title..."
            className="w-full rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 outline-none focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20 transition-all shadow-2xs"
          />
        </div>
      )}

      {/* List / Cards */}
      {displayedSessions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E5E0D8] dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 p-8 sm:p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 dark:bg-slate-800 text-stone-400 dark:text-slate-500 mb-3">
            {activeTab === "UPCOMING" ? <Calendar className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {activeTab === "UPCOMING"
              ? "No scheduled upcoming interviews"
              : "No completed interviews yet"}
          </h3>
          <p className="mt-1 max-w-sm mx-auto text-xs text-stone-500 dark:text-slate-400">
            {activeTab === "UPCOMING"
              ? "Paste an invite link or code above to add your scheduled assessment to this list."
              : "Completed interview sessions will automatically appear here once the call concludes."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {displayedSessions.map((s) => {
            const isEnded = s.status === "ENDED";
            const isLive = s.status === "LIVE";
            const hasSharedResult = Boolean(isEnded && s.evaluation && s.evaluation.shareWithCandidate);

            return (
              <div
                key={s.id}
                className="group relative rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-2xs hover:shadow-md hover:border-[#02A4EF]/30 dark:hover:border-[#02A4EF]/40 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  {/* Left info */}
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Status Badge */}
                      {isEnded ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
                          <CheckCircle2 className="h-3 w-3 text-stone-500" />
                          <span>Ended</span>
                        </span>
                      ) : isLive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 border border-red-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                          <span>Live Now</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#02A4EF]/10 border border-[#02A4EF]/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#02A4EF]">
                          <Calendar className="h-3 w-3" />
                          <span>Scheduled</span>
                        </span>
                      )}

                      {/* Scheduled / Ended Date */}
                      {s.scheduledAt ? (
                        <span
                          suppressHydrationWarning
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 dark:text-slate-300 bg-stone-50 dark:bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-[#E5E0D8] dark:border-slate-700/60"
                        >
                          <Clock className="h-3 w-3 text-[#02A4EF]" />
                          <span>{formatScheduledDateTime(s.scheduledAt)}</span>
                        </span>
                      ) : isEnded && s.endedAt ? (
                        <span
                          suppressHydrationWarning
                          className="inline-flex items-center gap-1 text-[11px] text-stone-500 dark:text-slate-400"
                        >
                          <span>Concluded on {formatScheduledDateTime(s.endedAt)}</span>
                        </span>
                      ) : (
                        <span
                          suppressHydrationWarning
                          className="inline-flex items-center gap-1 text-[11px] text-stone-400 dark:text-slate-500"
                        >
                          <span>Created {formatScheduledDateTime(s.createdAt)}</span>
                        </span>
                      )}

                      {/* Evaluation score badge if shared */}
                      {hasSharedResult && s.evaluation && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50">
                          <Sparkles className="h-3 w-3 text-emerald-600" />
                          <span>Evaluation Score: {s.evaluation.overallScore}/100</span>
                        </span>
                      )}
                    </div>

                    {/* Job Title */}
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                      {s.jobTitle}
                    </h3>

                    {/* Published Result Snippet for candidate if shared */}
                    {hasSharedResult && s.evaluation && (
                      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs space-y-1.5 mt-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-900 dark:text-emerald-300">
                            Assessment Feedback Received
                          </span>
                          <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            Score: {s.evaluation.overallScore}%
                          </span>
                        </div>
                        {s.evaluation.candidateFeedback && (
                          <p className="text-stone-700 dark:text-slate-300 text-[11px] line-clamp-2 leading-relaxed">
                            {s.evaluation.candidateFeedback}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Requirements / Specs pills */}
                    {!isEnded && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 dark:text-slate-400 pt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-stone-400" />
                          <span>{s.durationMinutes ? `${s.durationMinutes} min target` : "Open duration"}</span>
                        </span>

                        {s.cameraRequirement === "MANDATORY" && (
                          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                            <Camera className="h-3 w-3" />
                            <span>Webcam Required</span>
                          </span>
                        )}

                        {s.micRequirement === "MANDATORY" && (
                          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                            <Mic className="h-3 w-3" />
                            <span>Mic Required</span>
                          </span>
                        )}

                        {s.fullscreenRequirement === "MANDATORY" && (
                          <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                            <Maximize2 className="h-3 w-3" />
                            <span>Fullscreen Guard</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-2 sm:self-center shrink-0">
                    {!isEnded ? (
                      <>
                        <button
                          type="button"
                          onClick={() => copyJoinLink(s.candidateToken)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-800 hover:bg-stone-50 dark:hover:bg-slate-700 text-stone-700 dark:text-slate-200 px-3.5 py-2 text-xs font-semibold transition-all shadow-2xs cursor-pointer"
                          title="Copy Interview Join Link"
                        >
                          {copiedToken === s.candidateToken ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span className="text-emerald-600">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-stone-400" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>

                        <Link
                          href={`/join/${encodeURIComponent(s.candidateToken)}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-5 py-2 text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                        >
                          <Video className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
                          <span>{isLive ? "Join Live Room" : "Enter Waiting Room"}</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        {hasSharedResult && s.reportToken ? (
                          <Link
                            href={`/r/${encodeURIComponent(s.reportToken)}`}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>View Full Dossier</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-stone-100 dark:bg-slate-800/80 text-stone-500 dark:text-slate-400 text-xs font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Under Review</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
