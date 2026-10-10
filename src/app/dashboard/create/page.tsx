import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Calendar,
  Zap,
  Bot,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Video,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CreateInterviewTypePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=hr");
  if (user.role === "CANDIDATE") redirect("/candidate/dashboard");

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 pb-16 sm:pb-24">
      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        {/* Back Link */}
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors mb-6 group"
        >
          <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Dashboard</span>
        </Link>

        {/* Page Title */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-1 text-xs font-semibold text-stone-600 dark:text-slate-300 shadow-2xs mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-[#02A4EF] animate-pulse" />
            <span>Launch Interview Session</span>
          </div>
          <h1 className="font-sans text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            How would you like to create your interview?
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm text-stone-500 dark:text-slate-400">
            Choose a creation method tailored to your workflow—from conversational AI setup to scheduled pipeline assessments.
          </p>
        </div>

        {/* 3 Interactive Mode Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {/* Card 1: AI Assistant (Google Gemini) */}
          <Link
            href="/dashboard/assistant"
            className="group relative flex flex-col justify-between rounded-3xl border-2 border-[#02A4EF]/40 hover:border-[#02A4EF] bg-gradient-to-b from-white via-white to-sky-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/20 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200"
          >
            <div className="absolute -top-3 right-5">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#02A4EF] to-indigo-600 text-white text-[10px] font-extrabold px-3 py-0.5 shadow-md">
                <Sparkles className="h-2.5 w-2.5" />
                Gemini AI
              </span>
            </div>

            <div>
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-[#02A4EF] to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-[#02A4EF]/20 mb-5 group-hover:scale-105 transition-transform">
                <Bot className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors">
                AI Assistant
              </h2>
              <p className="mt-2 text-xs text-stone-500 dark:text-slate-400 leading-relaxed">
                Describe the role in plain English or any native language (Tamil, Hindi, Spanish, etc.). Our Gemini Assistant formulates technical questions and proctoring rules automatically.
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#02A4EF]">
              <span>Chat with Assistant</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1.5 transition-transform" />
            </div>
          </Link>

          {/* Card 2: Scheduled Interview */}
          <Link
            href="/dashboard/new"
            className="group flex flex-col justify-between rounded-3xl border border-[#E5E0D8] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200"
          >
            <div>
              <div className="h-12 w-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-[#02A4EF] border border-sky-100 dark:border-sky-900 flex items-center justify-center shadow-xs mb-5 group-hover:scale-105 transition-transform">
                <Calendar className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors">
                Scheduled Interview
              </h2>
              <p className="mt-2 text-xs text-stone-500 dark:text-slate-400 leading-relaxed">
                Set a future start date and time. Candidate access is securely locked until the scheduled time arrives. Includes custom questions, strict proctoring, and whitelist gating.
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 group-hover:text-[#02A4EF] transition-colors">
              <span>5-Step Guided Setup</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1.5 transition-transform" />
            </div>
          </Link>

          {/* Card 3: Instant Interview */}
          <Link
            href="/dashboard/instant"
            className="group flex flex-col justify-between rounded-3xl border border-[#E5E0D8] dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700/60 bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200"
          >
            <div>
              <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 border border-amber-100 dark:border-amber-900 flex items-center justify-center shadow-xs mb-5 group-hover:scale-105 transition-transform">
                <Zap className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors">
                Instant Interview
              </h2>
              <p className="mt-2 text-xs text-stone-500 dark:text-slate-400 leading-relaxed">
                Launch an active WebRTC room immediately with pre-configured defaults. Perfect for quick ad-hoc technical screenings and unplanned candidate calls.
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 group-hover:text-amber-500 transition-colors">
              <span>Start 1-Click Room</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1.5 transition-transform" />
            </div>
          </Link>
        </div>
      </main>
    </div>
  );
}
