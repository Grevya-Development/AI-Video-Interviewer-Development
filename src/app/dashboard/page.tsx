import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Plus,
  Video,
  FileBarChart,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  ArrowUpRight,
  UserCheck,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardSessionList } from "@/components/dashboard/DashboardSessionList";
import { InterviewPresetsManager } from "@/components/dashboard/InterviewPresetsManager";
import { GrevyaStripe } from "@/components/GrevyaStripe";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { verified?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=hr");
  if (user.role === "CANDIDATE") redirect("/candidate/dashboard");

  const sessions = await prisma.session.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { questions: true } },
      evaluation: { select: { decision: true, overallScore: true } },
    },
  });

  // Calculate Grevya Bento Metrics
  const totalSessions = sessions.length;
  const liveSessions = sessions.filter((s) => s.status === "LIVE").length;
  const evaluatedSessions = sessions.filter((s) => Boolean(s.evaluation));
  const evaluatedCount = evaluatedSessions.length;

  const totalScore = evaluatedSessions.reduce(
    (acc, curr) => acc + (curr.evaluation?.overallScore || 0),
    0
  );
  const avgScore = evaluatedCount > 0 ? Math.round(totalScore / evaluatedCount) : null;

  const approvedCount = sessions.filter(
    (s) => s.evaluation?.decision === "HIRE"
  ).length;

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 pb-12 sm:pb-16">
      <main className="mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* Email verification toast/banner */}
        {searchParams.verified === "true" && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/40 px-4 py-3.5 text-xs text-emerald-900 dark:text-emerald-200 shadow-2xs">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Email verified successfully!</p>
              <p className="text-emerald-700 dark:text-emerald-300 mt-0.5">
                Your Grevya account is fully activated. You can now launch and evaluate candidates.
              </p>
            </div>
          </div>
        )}

        {/* Dashboard Grevya Header */}
        <div className="mb-6 sm:mb-8 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between border-b border-[#E8E4DD] dark:border-slate-800 pb-5 sm:pb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1 text-[11px] font-semibold text-stone-600 dark:text-slate-300 shadow-2xs mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#80BA01]" />
              <span>Grevya Recruiter Operations</span>
            </div>
            <h1 className="font-sans text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Interviews & Telemetry
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-500 dark:text-slate-400 font-normal">
              Conduct autonomous WebRTC interviews, inspect live candidate feeds, and review AI scoring rubrics.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/new"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] text-white px-5 sm:px-6 py-2.5 text-xs font-semibold transition-all shadow-xs active:scale-95 w-full sm:w-auto"
            >
              <Plus className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
              <span>New Interview</span>
            </Link>
          </div>
        </div>

        {/* Grevya Bento Metrics Grid (2x2 on phone, 4 across on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-6 sm:mb-8">
          {/* Card 1: Total Sessions */}
          <div className="rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-5 shadow-2xs hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between text-stone-500 dark:text-slate-400 mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider truncate">
                Total Sessions
              </span>
              <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-stone-600 dark:text-slate-300 shrink-0">
                <Video className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </div>
            </div>
            <p className="font-sans text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {totalSessions}
            </p>
            <p className="mt-1 text-[10px] sm:text-[11px] text-stone-500 dark:text-slate-400 truncate">
              Registered candidate pipelines
            </p>
          </div>

          {/* Card 2: Live Rooms */}
          <div className="rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-5 shadow-2xs hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between text-stone-500 dark:text-slate-400 mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider truncate">
                Active Rooms
              </span>
              <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
              </div>
            </div>
            <p className="font-sans text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {liveSessions}
            </p>
            <p className="mt-1 text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-medium truncate">
              {liveSessions > 0 ? "Candidates in calls" : "No active calls"}
            </p>
          </div>

          {/* Card 3: Evaluated Dossiers */}
          <div className="rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-5 shadow-2xs hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between text-stone-500 dark:text-slate-400 mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider truncate">
                AI Evaluated
              </span>
              <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-xl bg-[#02A4EF]/10 dark:bg-[#02A4EF]/20 flex items-center justify-center text-[#02A4EF] shrink-0">
                <FileBarChart className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </div>
            </div>
            <p className="font-sans text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {evaluatedCount}
            </p>
            <p className="mt-1 text-[10px] sm:text-[11px] text-stone-500 dark:text-slate-400 truncate">
              {totalSessions > 0
                ? `${Math.round((evaluatedCount / totalSessions) * 100)}% coverage`
                : "Awaiting sessions"}
            </p>
          </div>

          {/* Card 4: Average Score */}
          <div className="rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-5 shadow-2xs hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between text-stone-500 dark:text-slate-400 mb-1.5 sm:mb-2">
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider truncate">
                Avg Score
              </span>
              <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-xl bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </div>
            </div>
            <p className="font-sans text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {avgScore !== null ? `${avgScore}/100` : "—"}
            </p>
            <p className="mt-1 text-[10px] sm:text-[11px] text-stone-500 dark:text-slate-400 truncate">
              {approvedCount > 0
                ? `${approvedCount} approved`
                : "No completed scorecards"}
            </p>
          </div>
        </div>

        {/* Session List with Interactive Toolbar */}
        <DashboardSessionList sessions={sessions} />

        {/* Dynamic Interview Presets (0 by default, user can create & use presets) */}
        <InterviewPresetsManager />
      </main>
    </div>
  );
}
