import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Brand } from "@/components/Brand";
import { GrevyaStripe } from "@/components/GrevyaStripe";
import { DevicePreflightCheck } from "@/components/candidate/DevicePreflightCheck";
import { CandidateCodeJoiner } from "@/components/candidate/CandidateCodeJoiner";
import {
  Video,
  Clock,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  BookOpen,
  HelpCircle,
  Calendar,
} from "lucide-react";

export default async function CandidateDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=candidate");
  if (user.role === "HR") redirect("/dashboard");

  // Fetch interviews where candidate is registered or joined
  const participations = await prisma.participant.findMany({
    where: {
      OR: [
        { email: user.email },
        ...(user.name ? [{ displayName: { contains: user.name, mode: "insensitive" as const } }] : []),
      ],
    },
    include: {
      session: {
        include: {
          _count: { select: { questions: true } },
          evaluation: { select: { decision: true, overallScore: true } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  // Scope sessions strictly to those the candidate was invited to or participated in.
  // Defaults to 0 sessions for new candidates.
  const candidateSessions = participations
    .map((p) => p.session)
    .filter((s, idx, self) => Boolean(s) && self.findIndex((o) => o.id === s.id) === idx);

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 pb-12 sm:pb-16">
      <main className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* Top Candidate Portal Header */}
        <div className="mb-6 sm:mb-8 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between border-b border-[#E8E4DD] dark:border-slate-800 pb-5 sm:pb-6">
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

        {/* 1. Quick Code Joiner Card */}
        <div className="mb-6 sm:mb-8">
          <CandidateCodeJoiner />
        </div>

        {/* 2. Interactive Pre-Flight Hardware Check */}
        <section id="device-check" className="mb-8 sm:mb-10 scroll-mt-24">
          <DevicePreflightCheck />
        </section>

        {/* 3. Assigned & Available Interviews */}
        <section className="mb-10 sm:mb-12">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Your Scheduled & Active Interviews
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Click below to launch your WebRTC video room directly.
              </p>
            </div>
          </div>

          {candidateSessions.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-10 text-center shadow-2xs">
              <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-stone-400 dark:text-slate-400 mx-auto mb-3">
                <Video className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">No scheduled sessions</h3>
              <p className="mt-1 text-xs text-stone-500 dark:text-slate-400 max-w-sm mx-auto">
                Once a hiring manager schedules an interview for you or sends an invite code, it will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {candidateSessions.map((session) => (
                <div
                  key={session.id}
                  className="group rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-2xs hover:shadow-md hover:border-[#02A4EF]/50 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Ready to Join</span>
                      </span>

                      <span className="text-[11px] font-mono text-stone-400 dark:text-slate-500">
                        {new Date(session.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors">
                      {session.jobTitle}
                    </h3>
                    <p className="mt-1 text-[11px] text-stone-500 dark:text-slate-400 line-clamp-2">
                      Grevya Autonomous Assessment · {session._count.questions} questions
                    </p>

                    <div className="mt-3 flex items-center gap-3 text-xs text-stone-500 dark:text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-stone-400 dark:text-slate-500" />
                        <span>{session.durationMinutes ? `${session.durationMinutes} min` : "Flexible"}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Proctored</span>
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#E8E4DD] dark:border-slate-800">
                    <Link
                      href={`/join/${session.candidateToken}`}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] text-white px-4 py-2 text-xs font-semibold transition-all shadow-xs active:scale-95"
                    >
                      <Video className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
                      <span>Enter Interview Room</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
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
