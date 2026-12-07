"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ArrowUp,
  Loader2,
  User,
  Clock,
  HelpCircle,
  Shield,
  Video,
  Check,
  Copy,
  ArrowRight,
  Maximize2,
  Lock,
  RotateCcw,
  CheckCircle2,
  ChevronRight,
  Mail,
  Zap,
} from "lucide-react";
import { GrevyaEmblem } from "@/components/GrevyaEmblem";

interface QuestionDraft {
  text: string;
}

export interface SessionDraft {
  jobTitle: string;
  jobDescription: string;
  durationMinutes: number | null;
  questions: QuestionDraft[];
  fullscreenRequirement: "MANDATORY" | "NOT_ALLOWED";
  cameraRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";
  micRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";
  screenShareRequirement: "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";
  requireAdmit: boolean;
  maxCandidates: number | null;
  allowedEmails: string[];
  isComplete: boolean;
  readyToLaunch?: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  draft?: SessionDraft | null;
  timestamp?: string;
}

const STARTER_PROMPTS = [
  {
    title: "Full-Stack Next.js & Node.js",
    desc: "30 mins, 4 coding questions, mandatory camera & mic",
    icon: "💻",
    prompt:
      "Create a 30-minute technical interview for a Senior Full-Stack Next.js & Node.js developer with 4 in-depth coding questions, mandatory camera and microphone, and standard proctoring.",
  },
  {
    title: "AI & ML Solutions Engineer",
    desc: "LLM RAG pipelines, inference latency & safety",
    icon: "🤖",
    prompt:
      "Design a 45-minute interview for an AI/ML Solutions Engineer evaluating LLM fine-tuning, RAG retrieval architectures, latency optimization, and safety guardrails.",
  },
  {
    title: "Mobile React Native Engineer",
    desc: "Cross-platform performance & state management",
    icon: "📱",
    prompt:
      "Set up a 30-minute interview for a React Native mobile developer focusing on performance profiling, offline sync, animations, and native bridges.",
  },
  {
    title: "Quick 15-min Technical Screen",
    desc: "Rapid screening call with core system questions",
    icon: "⚡",
    prompt:
      "Create a quick 15-minute technical screening interview with 3 high-signal baseline questions for an engineering candidate.",
  },
];

export function AiInterviewChatbot({
  onClose,
  currentUserEmail,
}: {
  onClose?: () => void;
  currentUserEmail?: string;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [createdSession, setCreatedSession] = useState<{
    id: string;
    candidateUrl: string;
    hrUrl: string;
    jobTitle: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Auto-resize textarea like ChatGPT
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        160
      )}px`;
    }
  }, [input]);

  async function handleSend(textToSend?: string) {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    setLoading(true);

    try {
      const payloadMessages = newMessages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/ai/create-session-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "AI Assistant failed to respond.");
      }

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.message,
        draft: data.sessionDraft || null,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content:
            "I encountered a temporary connection issue. Please make sure `GEMINI_API_KEY` is configured in your `.env`, or try rephrasing your prompt.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleLaunchDraft(draft: SessionDraft) {
    setLaunching(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle: draft.jobTitle,
          jobDescription: draft.jobDescription,
          durationMinutes: draft.durationMinutes,
          questions: draft.questions.map((q) => (typeof q === "string" ? q : q.text)),
          fullscreenRequirement: draft.fullscreenRequirement,
          cameraRequirement: draft.cameraRequirement,
          micRequirement: draft.micRequirement,
          screenShareRequirement: draft.screenShareRequirement,
          requireAdmit: draft.requireAdmit,
          maxCandidates: draft.maxCandidates,
          allowedEmails: Array.isArray(draft.allowedEmails) ? draft.allowedEmails.join(", ") : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to create session");
      }

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const sessionId = data.session?.id || data.sessionId;
      const candidateUrl = `${origin}/join/${sessionId}`;
      const hrUrl = `/interview/${sessionId}`;

      setCreatedSession({
        id: sessionId,
        candidateUrl,
        hrUrl,
        jobTitle: draft.jobTitle,
      });
    } catch (err: any) {
      alert(err?.message || "Failed to launch interview session.");
      setLaunching(false);
    }
  }

  const copyLink = () => {
    if (!createdSession) return;
    navigator.clipboard.writeText(createdSession.candidateUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const resetChat = () => {
    setMessages([]);
    setInput("");
    setCreatedSession(null);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* ChatGPT Top Navigation Bar */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-[#E8E4DD] dark:border-slate-800/80 bg-white/80 dark:bg-[#0B0F17]/80 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 shadow-2xs">
            <GrevyaEmblem size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Grevya Assistant
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#02A4EF]/10 px-2 py-0.5 text-[10px] font-bold text-[#02A4EF] dark:text-[#02A4EF] border border-[#02A4EF]/20">
                <Sparkles className="h-2.5 w-2.5" />
                Gemini 1.5 Flash
              </span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">
              Multilingual Interview Architect & AI Setup
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={resetChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-stone-300 dark:hover:border-slate-700 transition shadow-2xs cursor-pointer"
              title="Start a new conversation"
            >
              <RotateCcw className="h-3.5 w-3.5 text-stone-400" />
              <span className="hidden sm:inline">New Chat</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-stone-400 hover:text-slate-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Close Assistant"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Main Conversation Stream */}
      <div className="flex-1 overflow-y-auto">
        {createdSession ? (
          /* Post-Launch Success View */
          <div className="max-w-2xl mx-auto px-4 py-12 flex flex-col items-center justify-center text-center space-y-6">
            <div className="h-16 w-16 rounded-3xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center shadow-lg shadow-emerald-500/10">
              <Check className="h-8 w-8 stroke-[3]" />
            </div>

            <div>
              <div className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 mb-2">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Interview Room Live & Ready
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {createdSession.jobTitle}
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
                Your interview room has been provisioned with generated questions, strict proctoring guardrails, and AI telemetry rubrics.
              </p>
            </div>

            {/* Candidate Invite Box */}
            <div className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 shadow-sm text-left space-y-2">
              <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider">
                Candidate Invite Link
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdSession.candidateUrl}
                  className="flex-1 bg-stone-50 dark:bg-slate-800/90 border border-[#E5E0D8] dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none select-all"
                />
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-black dark:hover:bg-slate-100 text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full pt-2">
              <button
                type="button"
                onClick={() => router.push(createdSession.hrUrl)}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#02A4EF] hover:bg-[#0188C8] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#02A4EF]/25 transition-all cursor-pointer active:scale-95"
              >
                <Video className="h-4 w-4" />
                <span>Enter Meeting Room Now</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onClose) {
                    onClose();
                  } else {
                    router.push("/dashboard");
                  }
                  router.refresh();
                }}
                className="w-full inline-flex items-center justify-center px-5 py-3 rounded-full bg-white dark:bg-slate-800 border border-[#E5E0D8] dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        ) : messages.length === 0 ? (
          /* ChatGPT Empty / Welcome Hero State */
          <div className="max-w-3xl mx-auto px-4 py-8 sm:py-16 flex flex-col items-center justify-center text-center space-y-8">
            {/* Center Logo with Grevya Navbar Logo */}
            <div className="space-y-4 flex flex-col items-center">
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-3xl bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 flex items-center justify-center shadow-lg shadow-slate-200/50 dark:shadow-none hover:scale-105 transition-transform">
                <GrevyaEmblem size={44} />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  What interview would you like to build?
                </h1>
                <p className="mt-2 text-xs sm:text-sm text-stone-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
                  Tell me the role, tech stack, or seniority in plain English or any language (e.g. Tamil, Hindi, Spanish, French). I’ll formulate questions, guardrails, and launch your room.
                </p>
              </div>
            </div>

            {/* 4 Starter Prompts Grid (ChatGPT Style) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
              {STARTER_PROMPTS.map((starter, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(starter.prompt)}
                  className="group flex flex-col justify-between p-4 rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 hover:border-[#02A4EF] dark:hover:border-[#02A4EF] hover:bg-sky-50/20 dark:hover:bg-slate-800/50 shadow-2xs hover:shadow-md transition-all cursor-pointer text-left"
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className="text-base sm:text-lg">{starter.icon}</span>
                    <ChevronRight className="h-4 w-4 text-stone-400 dark:text-slate-500 group-hover:text-[#02A4EF] group-hover:translate-x-1 transition-all" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors">
                      {starter.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-stone-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {starter.desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Conversation Message Stream */
          <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
            {messages.map((m) => {
              const isAssistant = m.role === "assistant";

              return (
                <div
                  key={m.id}
                  className={`flex gap-3.5 sm:gap-4 ${
                    isAssistant ? "items-start" : "items-start flex-row-reverse"
                  }`}
                >
                  {/* Avatar Icon */}
                  {isAssistant ? (
                    <div className="h-8 w-8 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                      <GrevyaEmblem size={20} />
                    </div>
                  ) : (
                    <div className="h-8 w-8 rounded-xl bg-slate-900 dark:bg-[#02A4EF] text-white flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs mt-0.5">
                      {currentUserEmail ? currentUserEmail.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
                    </div>
                  )}

                  {/* Message Bubble & Content */}
                  <div
                    className={`flex flex-col space-y-3 max-w-[88%] sm:max-w-[85%] ${
                      isAssistant ? "items-start" : "items-end"
                    }`}
                  >
                    <div
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isAssistant
                          ? "bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 rounded-3xl rounded-tl-sm px-5 py-4 shadow-2xs text-slate-800 dark:text-slate-100"
                          : "bg-slate-900 dark:bg-[#02A4EF] text-white rounded-3xl rounded-tr-sm px-5 py-3 shadow-xs font-medium"
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{m.content}</div>

                      {/* ChatGPT-Style Formulated Interview Draft Card */}
                      {m.draft && m.draft.jobTitle && (
                        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#02A4EF] bg-[#02A4EF]/10 px-2 py-0.5 rounded-full mb-1">
                                <Sparkles className="h-2.5 w-2.5" />
                                Proposed Interview Plan
                              </div>
                              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                                {m.draft.jobTitle}
                              </h4>
                              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 line-clamp-3">
                                {m.draft.jobDescription}
                              </p>
                            </div>

                            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 shrink-0">
                              <Clock className="h-3.5 w-3.5 text-stone-500" />
                              {m.draft.durationMinutes
                                ? `${m.draft.durationMinutes} min`
                                : "Open-ended"}
                            </span>
                          </div>

                          {/* Settings & Guardrails Chips */}
                          <div className="flex flex-wrap gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-stone-700 dark:text-slate-300 font-medium">
                              <Maximize2 className="h-3 w-3 text-blue-500" />
                              Fullscreen: {m.draft.fullscreenRequirement === "MANDATORY" ? "Required" : "Optional"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-stone-700 dark:text-slate-300 font-medium">
                              <Video className="h-3 w-3 text-teal-500" />
                              Camera: {m.draft.cameraRequirement}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-stone-700 dark:text-slate-300 font-medium">
                              <HelpCircle className="h-3 w-3 text-purple-500" />
                              {m.draft.questions.length} Questions
                            </span>
                            {m.draft.requireAdmit && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-medium">
                                <Lock className="h-3 w-3 text-amber-500" />
                                Waiting Room
                              </span>
                            )}
                          </div>

                          {/* Questions List Accordion / Preview */}
                          {m.draft.questions.length > 0 && (
                            <div className="space-y-2 rounded-2xl bg-stone-50/80 dark:bg-slate-800/50 p-3.5 border border-slate-200/80 dark:border-slate-700/60">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                                Generated Technical Questions ({m.draft.questions.length})
                              </span>
                              <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-decimal list-inside">
                                {m.draft.questions.map((q, qIdx) => (
                                  <li key={qIdx} className="leading-snug">
                                    <span className="font-medium text-slate-900 dark:text-white">
                                      {typeof q === "string" ? q : q.text}
                                    </span>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          )}

                          {/* 1-Click Launch Button */}
                          <button
                            type="button"
                            onClick={() => handleLaunchDraft(m.draft!)}
                            disabled={launching}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white text-xs sm:text-sm font-bold transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
                          >
                            {launching ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Provisioning Room & AI Rubrics...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4 text-[#02A4EF] dark:text-white" />
                                <span>Launch This Interview Room</span>
                                <ArrowRight className="h-4 w-4 ml-1" />
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {m.timestamp && (
                      <span className="text-[10px] text-stone-400 dark:text-slate-500 px-2 font-mono">
                        {m.timestamp}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Thinking / Streaming Animation */}
            {loading && (
              <div className="flex items-center gap-3.5 text-stone-500 dark:text-slate-400 text-xs py-2">
                <div className="h-8 w-8 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 flex items-center justify-center shrink-0 shadow-2xs animate-pulse">
                  <GrevyaEmblem size={18} />
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 rounded-2xl px-4 py-2.5 shadow-2xs">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#02A4EF]" />
                  <span>Grevya Assistant is thinking...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* ChatGPT Floating Bottom Input Box */}
      {!createdSession && (
        <div className="shrink-0 max-w-3xl mx-auto w-full px-4 pb-4 sm:pb-6 pt-2">
          {/* Preset Pill Chips when conversation is ongoing */}
          {messages.length > 0 && messages.length < 5 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-2 text-[11px] no-scrollbar">
              {[
                "Add 3 more coding questions",
                "Make duration 45 mins",
                "Set camera & fullscreen mandatory",
                "Ready to launch, create room",
              ].map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 px-3 py-1 text-stone-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-[#02A4EF] whitespace-nowrap transition cursor-pointer shadow-2xs"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* ChatGPT Style Input Container */}
          <div className="relative rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-md focus-within:border-[#02A4EF] focus-within:ring-2 focus-within:ring-[#02A4EF]/20 transition-all">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-end gap-2 p-2.5 sm:p-3"
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={1}
                placeholder="Message Grevya Assistant in any language (English, Tamil, Hindi, Spanish...)"
                disabled={loading || launching}
                className="flex-1 max-h-40 resize-none bg-transparent px-3 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 outline-none leading-relaxed"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading || launching}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-slate-900 dark:bg-[#02A4EF] text-white flex items-center justify-center disabled:opacity-30 hover:bg-black dark:hover:bg-[#0188C8] transition-all shadow-xs shrink-0 cursor-pointer active:scale-95 mb-0.5"
                title="Send message (Enter)"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4 stroke-[2.5]" />
                )}
              </button>
            </form>
          </div>

          <p className="mt-2 text-center text-[10px] sm:text-[11px] text-stone-400 dark:text-slate-500">
            Grevya Assistant utilizes Google Gemini AI to construct interview pipelines. Please verify details before candidate launch.
          </p>
        </div>
      )}
    </div>
  );
}
