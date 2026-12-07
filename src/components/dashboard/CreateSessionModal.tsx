"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Zap,
  Bot,
  Sparkles,
  ArrowRight,
  Loader2,
  X,
  Video,
  Check,
  Copy,
} from "lucide-react";
import { AiInterviewChatbot } from "./AiInterviewChatbot";

interface CreateSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserEmail?: string;
}

export function CreateSessionModal({
  isOpen,
  onClose,
  currentUserEmail,
}: CreateSessionModalProps) {
  const router = useRouter();
  const [activeMode, setActiveMode] = useState<"SELECT" | "INSTANT" | "AI_ASSISTANT">("SELECT");
  const [instantTitle, setInstantTitle] = useState("Instant Technical Interview");
  const [instantLoading, setInstantLoading] = useState(false);
  const [instantCreated, setInstantCreated] = useState<{
    sessionId: string;
    candidateUrl: string;
    hrUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  async function handleCreateInstant() {
    setInstantLoading(true);
    try {
      const res = await fetch("/api/sessions/instant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle: instantTitle }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to launch instant room");
      }

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const sessionId = data.sessionId;
      const candidateUrl = `${origin}/join/${sessionId}`;
      const hrUrl = `/interview/${sessionId}`;

      setInstantCreated({ sessionId, candidateUrl, hrUrl });
    } catch (err: any) {
      alert(err?.message || "Failed to create instant session");
    } finally {
      setInstantLoading(false);
    }
  }

  const copyInstantLink = () => {
    if (!instantCreated) return;
    navigator.clipboard.writeText(instantCreated.candidateUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    setActiveMode("SELECT");
    setInstantCreated(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative w-full max-w-xl">
        {activeMode === "AI_ASSISTANT" ? (
          <AiInterviewChatbot
            onClose={handleClose}
            currentUserEmail={currentUserEmail}
          />
        ) : activeMode === "INSTANT" ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Instant Interview Room
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pre-configured live room for immediate technical evaluations
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMode("SELECT")}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {instantCreated ? (
              <div className="space-y-4 text-center py-2">
                <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <Check className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    Room is Live!
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Share the candidate link below or enter the meeting room.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-left">
                  <input
                    type="text"
                    readOnly
                    value={instantCreated.candidateUrl}
                    className="flex-1 bg-transparent text-xs font-mono text-slate-700 dark:text-slate-200 outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={copyInstantLink}
                    className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shrink-0"
                  >
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => router.push(instantCreated.hrUrl)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#02A4EF] hover:bg-[#0188C8] text-white text-xs font-bold shadow-md shadow-[#02A4EF]/20"
                  >
                    <Video className="h-4 w-4" />
                    <span>Join Room Now</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Interview / Role Title
                  </label>
                  <input
                    type="text"
                    value={instantTitle}
                    onChange={(e) => setInstantTitle(e.target.value)}
                    placeholder="e.g. Quick Technical Screen - React"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-white flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Included Sensible Defaults:
                  </div>
                  <ul className="list-disc list-inside text-slate-500 dark:text-slate-400 space-y-0.5">
                    <li>3 standard technical baseline questions</li>
                    <li>Live WebRTC Audio & Video, Camera & Mic enabled</li>
                    <li>Automatic real-time speech transcription & AI notes</li>
                  </ul>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveMode("SELECT")}
                    className="px-4 py-2.5 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateInstant}
                    disabled={instantLoading || !instantTitle.trim()}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
                  >
                    {instantLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Launching Room...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="h-3.5 w-3.5" />
                        <span>Start Instant Room</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Mode Selector View */
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[10px] font-bold text-[#02A4EF] uppercase tracking-wider">
                  Grevya Operations
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Create New Interview
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose how you want to configure and launch your session
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:gap-3.5">
              {/* Option 1: AI Assistant (Google Gemini) */}
              <button
                type="button"
                onClick={() => setActiveMode("AI_ASSISTANT")}
                className="group relative flex items-start gap-4 p-4 rounded-2xl border-2 border-[#02A4EF]/30 hover:border-[#02A4EF] bg-gradient-to-br from-[#02A4EF]/5 via-indigo-500/5 to-transparent hover:from-[#02A4EF]/10 dark:hover:from-[#02A4EF]/15 text-left transition-all shadow-xs hover:shadow-md cursor-pointer"
              >
                <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-[#02A4EF] to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-[#02A4EF]/25 group-hover:scale-105 transition-transform">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors">
                      Create with AI Assistant
                    </h3>
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-[#02A4EF] text-white">
                      <Sparkles className="h-2 w-2" />
                      Gemini
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Tell our Gemini AI what you need in plain English or your preferred native language. It creates tailored questions & proctoring guardrails for you.
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#02A4EF] group-hover:translate-x-1 transition-all shrink-0 mt-1" />
              </button>

              {/* Option 2: Create Interview (Guided Wizard) */}
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  router.push("/dashboard/new");
                }}
                className="group flex items-start gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/90 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left transition-all shadow-xs hover:shadow-md cursor-pointer"
              >
                <div className="h-11 w-11 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-[#02A4EF] border border-sky-100 dark:border-sky-900 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors">
                    Create Interview
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Configure step-by-step with custom question generation, schedule timing or start immediately, strict full-screen & device requirements, and candidate email whitelisting.
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#02A4EF] group-hover:translate-x-1 transition-all shrink-0 mt-1" />
              </button>

              {/* Option 3: Instant Interview */}
              <button
                type="button"
                onClick={() => setActiveMode("INSTANT")}
                className="group flex items-start gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/90 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left transition-all shadow-xs hover:shadow-md cursor-pointer"
              >
                <div className="h-11 w-11 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 border border-amber-100 dark:border-amber-900 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Zap className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors">
                    Instant Interview
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Launch a live room in 1-click with standard technical baseline questions. Ideal for ad-hoc screenings and urgent technical calls.
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-500 group-hover:translate-x-1 transition-all shrink-0 mt-1" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
