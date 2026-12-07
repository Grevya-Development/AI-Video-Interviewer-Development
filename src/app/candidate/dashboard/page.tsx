import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DevicePreflightCheck } from "@/components/candidate/DevicePreflightCheck";
import { CandidateCodeJoiner } from "@/components/candidate/CandidateCodeJoiner";
import { CandidateMeetingsList } from "@/components/candidate/CandidateMeetingsList";
import {
  ShieldCheck,
  BookOpen,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CandidateDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=candidate");
  if (user.role === "HR") redirect("/dashboard");

  const userEmail = (user.email || "").trim().toLowerCase();
  let sessions: any[] = [];
  try {
    sessions = await prisma.session.findMany({
      where: {
        OR: [
          {
            participants: {
              some: {
                email: { equals: userEmail, mode: "insensitive" },
              },
            },
          },
          {
            allowedEmails: {
              contains: userEmail,
              mode: "insensitive",
            },
          },
        ],
      },
      include: {
        evaluation: true,
        _count: {
          select: { questions: true, participants: true },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  } catch (err) {
    console.error("[CandidateDashboardPage] Error fetching sessions:", err);
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 pb-12 sm:pb-16">
      <main className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 pt-6 sm:pt-10 space-y-6 sm:space-y-8">
        {/* Top Candidate Portal Header */}
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between border-b border-[#E8E4DD] dark:border-slate-800 pb-5 sm:pb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1 text-[11px] font-semibold text-stone-700 dark:text-slate-300 shadow-2xs mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#80BA01]" />
              <span>Grevya Candidate Portal</span>
              <span className="text-stone-300 dark:text-slate-700">·</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">Applicant Verified</span>
            </div>
            <h1 className="font-sans text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Welcome back, {user.name || user.email.split("@")[0]}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-500 dark:text-slate-400 font-normal">
              Join your live AI video interviews, conduct pre-flight audio/camera checks, and review assessment feedback.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="#device-check"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-4 py-2 text-xs font-semibold shadow-2xs transition-all w-full sm:w-auto"
              title="Run device pre-flight check"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#80BA01]" />
              <span>Device Pre-Flight Check</span>
            </a>
          </div>
        </div>

        {/* 1. Candidate's Scheduled & Past Meetings List */}
        <section>
          <CandidateMeetingsList sessions={sessions} />
        </section>

        {/* 2. Quick Code Joiner Card */}
        <section>
          <CandidateCodeJoiner />
        </section>

        {/* 3. Interactive Pre-Flight Hardware Check */}
        <section id="device-check" className="scroll-mt-24">
          <DevicePreflightCheck />
        </section>

        {/* 4. AI Interview Best Practices Guide */}
        <section className="rounded-3xl border border-[#E5E0D8] bg-white p-6 sm:p-8 shadow-2xs">
          <div className="flex items-center gap-2 mb-4">
            <div className="h-8 w-8 rounded-xl bg-[#02A4EF]/10 flex items-center justify-center text-[#02A4EF]">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Candidate Best Practices for AI Video Interviews
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Tips to ensure clear communication and an accurate assessment.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-900/60 p-4 text-xs">
              <span className="font-bold text-slate-900 dark:text-white block mb-1">
                1. Structure with STAR
              </span>
              <p className="text-stone-600 dark:text-slate-400 leading-relaxed text-[11px]">
                Outline Situation, Task, Action, and Result. Provide quantifiable impact and engineering decisions.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-900/60 p-4 text-xs">
              <span className="font-bold text-slate-900 dark:text-white block mb-1">
                2. Natural Speaking Pace
              </span>
              <p className="text-stone-600 dark:text-slate-400 leading-relaxed text-[11px]">
                Speak clearly into your microphone. The AI will listen until you finish before generating adaptive follow-ups.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-900/60 p-4 text-xs">
              <span className="font-bold text-slate-900 dark:text-white block mb-1">
                3. Camera Alignment
              </span>
              <p className="text-stone-600 dark:text-slate-400 leading-relaxed text-[11px]">
                Keep your camera eye-level and face well lit. The integrity guard verifies single-candidate face presence.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
