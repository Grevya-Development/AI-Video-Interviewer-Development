"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Zap,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Video,
  Check,
  Copy,
  Sparkles,
  Shield,
  FileText,
  HelpCircle,
} from "lucide-react";

export default function InstantInterviewPage() {
  const router = useRouter();
  const [jobTitle, setJobTitle] = useState("Instant Technical Interview");
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{
    sessionId: string;
    candidateUrl: string;
    hrUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCreate() {
    if (!jobTitle.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/sessions/instant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to create instant session");
      }

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const sessionId = data.sessionId;
      const candidateUrl = `${origin}/join/${sessionId}`;
      const hrUrl = `/interview/${sessionId}`;

      setCreated({ sessionId, candidateUrl, hrUrl });
    } catch (err: any) {
      alert(err?.message || "Failed to create instant session");
    } finally {
      setLoading(false);
    }
  }

  const copyLink = () => {
    if (!created) return;
    navigator.clipboard.writeText(created.candidateUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 pb-16 sm:pb-24">
      <main className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        {/* Back Link */}
        <Link
          href="/dashboard/create"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors mb-6 group"
        >
          <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Create Options</span>
        </Link>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 shadow-xl p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="flex items-start gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
            <div className="h-12 w-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0 shadow-xs">
              <Zap className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 mb-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                1-Click Live Setup
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Instant Interview Room
              </h1>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                Quickly launch an active room with smart sensible defaults and invite candidate immediately.
              </p>
            </div>
          </div>

          {created ? (
            /* Created Success State */
            <div className="space-y-5 text-center py-3">
              <div className="h-14 w-14 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center mx-auto">
                <Check className="h-7 w-7" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 mb-1.5">
                  Interview Room is Live
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {jobTitle}
                </h2>
                <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                  Your WebRTC interview room is ready. Share the candidate invite link below to start interviewing.
                </p>
              </div>

              {/* Candidate Link Box */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 text-left space-y-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Candidate Invite Link
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={created.candidateUrl}
                    className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-300 outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-black dark:hover:bg-slate-100 text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => router.push(created.hrUrl)}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#02A4EF] hover:bg-[#0188C8] text-white text-xs font-bold shadow-lg shadow-[#02A4EF]/25 transition-all cursor-pointer active:scale-95"
                >
                  <Video className="h-4 w-4" />
                  <span>Join Room as HR</span>
                </button>
                <Link
                  href="/dashboard"
                  className="w-full inline-flex items-center justify-center py-3 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors"
                >
                  Return to Dashboard
                </Link>
              </div>
            </div>
          ) : (
            /* Creation Form */
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  Interview / Role Title
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Quick Technical Screen - React"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20 transition-all"
                />
              </div>

              {/* Pre-configured Highlights */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  Included Baseline Defaults:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Video className="h-3.5 w-3.5 text-[#02A4EF]" />
                    <span>Camera & Mic Mandatory</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HelpCircle className="h-3.5 w-3.5 text-[#02A4EF]" />
                    <span>3 Standard Technical Questions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-[#02A4EF]" />
                    <span>Real-time Speech Transcription</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[#02A4EF]" />
                    <span>AI Dossier & Evaluation Report</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCreate}
                disabled={loading || !jobTitle.trim()}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-slate-900 hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] text-white text-xs font-bold shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Launching Interview Room...</span>
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4 text-amber-400" />
                    <span>Launch Instant Room Now</span>
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
