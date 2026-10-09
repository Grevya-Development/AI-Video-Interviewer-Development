"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Video,
  FileBarChart,
  Clock,
  Search,
  Copy,
  Check,
  Plus,
  ExternalLink,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import { DeleteSessionButton } from "@/components/DeleteSessionButton";

interface SessionItem {
  id: string;
  jobTitle: string;
  status: "DRAFT" | "LIVE" | "ENDED";
  durationMinutes: number | null;
  reportToken: string | null;
  createdAt: Date | string;
  _count: { questions: number };
  evaluation: {
    decision: "HIRE" | "HOLD" | "REJECT";
    overallScore: number;
  } | null;
}

interface DashboardSessionListProps {
  sessions: SessionItem[];
}

const statusConfig = {
  LIVE: {
    label: "LIVE ROOM",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80 font-bold",
    dot: "bg-emerald-500 animate-pulse",
  },
  DRAFT: {
    label: "DRAFT",
    badge: "bg-stone-100 text-stone-700 border-stone-200/80 font-medium",
    dot: "bg-stone-400",
  },
  ENDED: {
    label: "COMPLETED",
    badge: "bg-sky-50 text-sky-700 border-sky-200/80 font-medium",
    dot: "bg-sky-500",
  },
};

const decisionConfig = {
  HIRE: {
    label: "APPROVED",
    style: "bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold",
  },
  HOLD: {
    label: "ON HOLD",
    style: "bg-amber-50 text-amber-800 border-amber-200 font-semibold",
  },
  REJECT: {
    label: "REJECTED",
    style: "bg-rose-50 text-rose-800 border-rose-200 font-semibold",
  },
};

export function DashboardSessionList({ sessions }: DashboardSessionListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LIVE" | "DRAFT" | "ENDED">("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filter sessions based on search query and status filter
  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      const matchesSearch = s.jobTitle.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [sessions, searchTerm, statusFilter]);

  const copyCandidateLink = (id: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const candidateUrl = `${origin}/join/${id}`;
    navigator.clipboard.writeText(candidateUrl);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  const statusCounts = useMemo(() => {
    return {
      ALL: sessions.length,
      LIVE: sessions.filter((s) => s.status === "LIVE").length,
      DRAFT: sessions.filter((s) => s.status === "DRAFT").length,
      ENDED: sessions.filter((s) => s.status === "ENDED").length,
    };
  }, [sessions]);

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between pt-2">
        {/* Status Filter Tabs (segmented 4-col control on mobile, sleek inline pill on desktop, scrollbar hidden) */}
        <div className="w-full sm:w-auto grid grid-cols-4 sm:flex items-center gap-1 sm:gap-1.5 p-1 rounded-full bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 shadow-2xs no-scrollbar overflow-x-auto">
          {(["ALL", "LIVE", "DRAFT", "ENDED"] as const).map((tab) => {
            const isActive = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-full px-2 sm:px-3.5 py-1.5 sm:py-1 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap flex items-center justify-center gap-1 ${
                  isActive
                    ? "bg-slate-900 dark:bg-[#02A4EF] text-white shadow-xs"
                    : "text-stone-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-[#F3EFEA] dark:hover:bg-slate-800"
                }`}
              >
                <span>{tab === "ALL" ? "All" : tab.charAt(0) + tab.slice(1).toLowerCase()}</span>
                {tab === "ALL" && <span className="hidden md:inline">Interviews</span>}
                <span
                  className={`text-[10px] sm:text-[11px] rounded-full px-1.5 py-0.2 ${
                    isActive ? "bg-white/20 text-white" : "bg-stone-200/70 dark:bg-slate-800 text-stone-600 dark:text-slate-300"
                  }`}
                >
                  {statusCounts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 dark:text-slate-500 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by job title..."
            className="w-full rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-4 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 outline-none focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20 transition-all shadow-2xs"
          />
        </div>
      </div>

      {/* Session Cards Grid */}
      {filteredSessions.length === 0 ? (
        <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-8 sm:p-12 text-center shadow-2xs">
          <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-stone-400 dark:text-slate-400 mx-auto mb-4">
            <Video className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">No interviews found</h3>
          <p className="mt-1 text-xs text-stone-500 dark:text-slate-400 max-w-sm mx-auto">
            {searchTerm || statusFilter !== "ALL"
              ? "Try adjusting your search query or status filter to see sessions."
              : "Launch your first autonomous interview session to invite candidates and generate AI dossiers."}
          </p>
          {searchTerm || statusFilter !== "ALL" ? (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("ALL");
              }}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#02A4EF] hover:underline"
            >
              Reset filters
            </button>
          ) : (
            <Link
              href="/dashboard/new"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-[#02A4EF] text-white hover:bg-black dark:hover:bg-[#0188C8] px-6 py-2.5 text-xs font-semibold transition-all shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Interview</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-3.5">
          {filteredSessions.map((s) => {
            const currentStatus = statusConfig[s.status] || statusConfig.DRAFT;
            const evalInfo = s.evaluation ? decisionConfig[s.evaluation.decision] : null;

            return (
              <div
                key={s.id}
                className="group rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-2xs hover:shadow-md hover:border-stone-300 dark:hover:border-slate-700 transition-all flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-4"
              >
                {/* Left details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] border ${currentStatus.badge}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${currentStatus.dot}`} />
                      {currentStatus.label}
                    </span>

                    {evalInfo && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] border ${evalInfo.style}`}
                      >
                        <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {evalInfo.label} · {s.evaluation?.overallScore}/100
                        </span>
                      </span>
                    )}

                    <span className="text-[10px] sm:text-[11px] text-stone-400 dark:text-slate-500 font-mono">
                      {new Date(s.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
                    {s.jobTitle}
                  </h3>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-[11px] sm:text-xs text-stone-500 dark:text-slate-400">
                    <span className="flex items-center gap-1 sm:gap-1.5">
                      <HelpCircle className="h-3.5 w-3.5 text-stone-400 dark:text-slate-500 shrink-0" />
                      <span>{s._count.questions} questions</span>
                    </span>

                    <span className="flex items-center gap-1 sm:gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-stone-400 dark:text-slate-500 shrink-0" />
                      <span>{s.durationMinutes ? `${s.durationMinutes} min target` : "Flexible"}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => copyCandidateLink(s.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                      title="Copy candidate invite link"
                    >
                      {copiedId === s.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-stone-400 dark:text-slate-500 shrink-0" />
                          <span>Copy link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E8E4DD] dark:border-slate-800 shrink-0">
                  <Link
                    href={`/interview/${s.id}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-800 hover:bg-[#F4F0E8] dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-3.5 sm:px-4 py-2 text-xs font-semibold transition-all shadow-2xs active:scale-95 flex-1 sm:flex-initial"
                  >
                    <Video className="h-3.5 w-3.5 text-stone-600 dark:text-slate-400 shrink-0" />
                    <span>{s.status === "ENDED" ? "Re-open" : "Open Room"}</span>
                  </Link>

                  {s.evaluation ? (
                    <Link
                      href={`/r/${s.reportToken}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-3.5 sm:px-4 py-2 text-xs font-semibold transition-all shadow-2xs active:scale-95 flex-1 sm:flex-initial"
                    >
                      <FileBarChart className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white shrink-0" />
                      <span>AI Dossier</span>
                    </Link>
                  ) : (
                    <Link
                      href={`/interview/${s.id}`}
                      className="inline-flex items-center justify-center gap-1 rounded-full bg-[#02A4EF]/10 dark:bg-[#02A4EF]/20 hover:bg-[#02A4EF]/20 text-[#0079B8] dark:text-[#38BDF8] px-3.5 py-2 text-xs font-semibold transition-colors flex-1 sm:flex-initial"
                    >
                      <span>Evaluate</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </Link>
                  )}

                  <DeleteSessionButton sessionId={s.id} jobTitle={s.jobTitle} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
