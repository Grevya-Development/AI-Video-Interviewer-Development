import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CandidateRoom } from "@/components/interview/CandidateRoom";
import { ScheduledWaitingRoom } from "@/components/interview/ScheduledWaitingRoom";
import { getCurrentUser } from "@/lib/auth";
import { ShieldAlert, Users, CheckCircle2, ArrowRight } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function JoinPage({
  params,
}: {
  params: { token: string };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?role=candidate&next=/join/${encodeURIComponent(params.token)}`);
  }

  let session: any = null;
  try {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM "Session" WHERE "candidateToken" = $1 OR "id" = $1 LIMIT 1`,
      params.token
    );
    if (rows && rows.length > 0) {
      session = rows[0];
    } else {
      session = await prisma.session.findFirst({
        where: {
          OR: [
            { candidateToken: params.token },
            { id: params.token },
          ],
        },
      });
    }
  } catch {
    try {
      session = await prisma.session.findFirst({
        where: {
          OR: [
            { candidateToken: params.token },
            { id: params.token },
          ],
        },
      });
    } catch {
      session = null;
    }
  }

  if (!session) notFound();

  // Auto-link candidate participant record if not yet linked
  try {
    const existing = await prisma.participant.findFirst({
      where: { sessionId: session.id, email: user.email },
    });
    if (!existing) {
      const candidateDisplayName = user.name || user.email.split("@")[0] || "Candidate";
      await prisma.participant.create({
        data: {
          sessionId: session.id,
          role: "CANDIDATE",
          displayName: candidateDisplayName,
          email: user.email,
          admitted: !Boolean(session.requireAdmit),
          identity: `candidate-${session.id}-${user.id}`,
          joinedAt: new Date(),
        },
      });
    }
  } catch (err) {
    // Non-fatal if raw query / schema conflict
  }

  if (session.status === "ENDED") {
    return (
      <div className="flex h-[calc(100dvh-56px)] flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-slate-900 dark:text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-200 dark:bg-slate-800 text-stone-600 dark:text-slate-300 mb-4 shadow-sm">
          <CheckCircle2 className="h-8 w-8 text-emerald-500" />
        </div>
        <h1 className="text-2xl font-bold">This interview has ended</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-md text-sm">
          Thank you for completing your assessment session. You can review your scheduled and concluded interviews in your candidate dashboard.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Link
            href="/candidate/dashboard"
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] px-6 py-2.5 text-xs font-bold text-white shadow-md transition-all active:scale-95"
          >
            <span>Go to Candidate Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  // 1. Check candidate email whitelist restriction
  if (session.allowedEmails && session.allowedEmails.trim()) {
    const list = String(session.allowedEmails)
      .split(/[\n,;]+/)
      .map((e: string) => e.trim().toLowerCase())
      .filter(Boolean);
    const userEmail = (user.email || "").trim().toLowerCase();
    if (list.length > 0 && !list.includes(userEmail)) {
      return (
        <div className="flex h-[calc(100dvh-56px)] flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-slate-900 dark:text-white">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 mb-4 shadow-lg shadow-amber-500/10">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold">Access Restricted</h1>
          <p className="mt-2.5 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            This interview session is reserved only for invited candidates. You are currently authenticated as{" "}
            <span className="font-semibold text-slate-900 dark:text-white underline underline-offset-4 decoration-amber-500">
              {user.email}
            </span>
            , which is not registered on the invite whitelist for this role.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <a
              href="/auth/signout"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all"
            >
              Sign In with Invited Email
            </a>
          </div>
        </div>
      );
    }
  }

  // 2. Check candidate capacity limit (only for new candidates)
  if (session.maxCandidates && session.maxCandidates > 0) {
    const existingParticipant = await prisma.participant.findFirst({
      where: { sessionId: session.id, role: "CANDIDATE", email: user.email },
    });

    if (!existingParticipant) {
      const candidateCount = await prisma.participant.count({
        where: {
          sessionId: session.id,
          role: "CANDIDATE",
          joinedAt: { not: null },
        },
      });

      if (candidateCount >= session.maxCandidates) {
        return (
          <div className="flex h-[calc(100dvh-56px)] flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-slate-900 dark:text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-500 mb-4 shadow-lg shadow-blue-500/10">
              <Users className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold">Meeting Capacity Reached</h1>
            <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
              This interview has reached its maximum allowed candidate capacity ({session.maxCandidates}).
              Please contact the hiring team for assistance.
            </p>
          </div>
        );
      }
    }
  }

  // 3. Check Scheduled Interview Access Gate (Future start time)
  if (session.scheduledAt) {
    const scheduledTime = new Date(session.scheduledAt).getTime();
    if (scheduledTime > Date.now()) {
      return (
        <ScheduledWaitingRoom
          jobTitle={session.jobTitle}
          scheduledAt={session.scheduledAt}
          candidateToken={session.candidateToken}
          sessionId={session.id}
        />
      );
    }
  }

  return (
    <CandidateRoom
      candidateToken={session.candidateToken}
      sessionId={session.id}
      jobTitle={session.jobTitle}
      policy={{
        requireAdmit: session.requireAdmit,
        screenShareRequirement: (session.screenShareRequirement as any) || "OPTIONAL",
        cameraRequirement: (session.cameraRequirement as any) || "MANDATORY",
        micRequirement: (session.micRequirement as any) || "MANDATORY",
        fullscreenRequirement: (session.fullscreenRequirement as any) || "MANDATORY",
      }}
    />
  );
}
