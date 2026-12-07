import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MinusCircle, XCircle, AlertCircle, ArrowLeft, Flag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { RUBRIC_DIMENSIONS, type DimensionScores } from "@/lib/rubric";
import { ScoreChart } from "@/components/report/ScoreChart";
import { PrintButton } from "@/components/report/PrintButton";
import { CopyLinkButton } from "@/components/report/CopyLinkButton";
import { DownloadTranscriptButton } from "@/components/report/DownloadTranscriptButton";
import { Brand } from "@/components/Brand";

export const dynamic = "force-dynamic";

const decisionMeta = {
  HIRE: {
    label: "Approved",
    cls: "bg-green-100 text-green-800 border-green-200",
    Icon: CheckCircle2,
    bar: "bg-green-600",
  },
  HOLD: {
    label: "Hold",
    cls: "bg-amber-100 text-amber-800 border-amber-200",
    Icon: MinusCircle,
    bar: "bg-amber-500",
  },
  REJECT: {
    label: "Reject",
    cls: "bg-red-100 text-red-800 border-red-200",
    Icon: XCircle,
    bar: "bg-red-600",
  },
} as const;

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: { token: string };
  searchParams?: { candidate?: string };
}) {
  const user = await getCurrentUser();

  const session = await prisma.session.findUnique({
    where: { reportToken: params.token },
    include: {
      evaluation: true,
      questions: { orderBy: { order: "asc" } },
      flags: { orderBy: { timestampMs: "asc" } },
      participants: true,
      transcript: {
        orderBy: { startMs: "asc" },
        select: { speakerRole: true, text: true, startMs: true },
      },
    },
  });

  if (!session) notFound();

  if (!session.evaluation) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-center">
        <div className="card max-w-md p-8">
          <AlertCircle className="mx-auto h-8 w-8 text-amber-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">
            Evaluation pending
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            This interview hasn&apos;t been evaluated yet. Once the interviewer
            ends the session and runs the evaluation, the report will appear
            here.
          </p>
        </div>
      </main>
    );
  }

  const rawEval = session.evaluation;
  const candidateEvaluationsMap = (rawEval.candidateEvaluations as Record<string, any>) || {};
  const candidateKeys = Object.keys(candidateEvaluationsMap);

  // Determine active candidate record
  let activeCandidateKey = "";
  if (candidateKeys.length > 0) {
    const candidateParam = (searchParams?.candidate || "").toLowerCase().trim();
    const userEmail = (user?.email || "").toLowerCase().trim();
    
    if (candidateParam && candidateEvaluationsMap[candidateParam]) {
      activeCandidateKey = candidateParam;
    } else if (userEmail && candidateEvaluationsMap[userEmail]) {
      activeCandidateKey = userEmail;
    } else {
      activeCandidateKey = candidateKeys[0];
    }
  }

  const activeRecord = activeCandidateKey && candidateEvaluationsMap[activeCandidateKey]
    ? candidateEvaluationsMap[activeCandidateKey]
    : rawEval;

  const decision = (activeRecord.decision || rawEval.decision || "HOLD") as keyof typeof decisionMeta;
  const meta = decisionMeta[decision] || decisionMeta.HOLD;
  const overallScore = typeof activeRecord.overallScore === "number" ? activeRecord.overallScore : rawEval.overallScore;
  const dims = (activeRecord.dimensionScores || rawEval.dimensionScores) as unknown as DimensionScores;
  const hireRationale = activeRecord.hireRationale ?? rawEval.hireRationale;
  const strengths: string[] = Array.isArray(activeRecord.strengths)
    ? activeRecord.strengths
    : rawEval.strengths || [];
  const gaps: string[] = Array.isArray(activeRecord.gaps)
    ? activeRecord.gaps
    : rawEval.gaps || [];
  const candidateFeedback = activeRecord.candidateFeedback ?? rawEval.candidateFeedback;
  const improvementSuggestions: string[] = Array.isArray(activeRecord.improvementSuggestions)
    ? activeRecord.improvementSuggestions
    : rawEval.improvementSuggestions || [];
  const candidateName = activeRecord.candidateName || rawEval.candidateName || null;
  const candidateEmail = activeRecord.candidateEmail || rawEval.candidateEmail || null;

  const chartData = RUBRIC_DIMENSIONS.map((d) => ({
    label: d.label,
    score: dims?.[d.key]?.score ?? 0,
  }));

  const askedCount = session.questions.filter((q) => q.status === "ASKED").length;

  return (
    <main className="min-h-screen bg-slate-50 py-8 print:bg-white">
      <div className="mx-auto max-w-3xl px-6">
        {/* Top Navigation & Actions Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 no-print">
          <div>
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
              </Link>
            ) : <div />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyLinkButton path={`/r/${session.reportToken}${activeCandidateKey ? `?candidate=${encodeURIComponent(activeCandidateKey)}` : ""}`} />
            <PrintButton />
            <DownloadTranscriptButton
              segments={session.transcript}
              jobTitle={session.jobTitle}
            />
          </div>
        </div>

        {/* Title & Candidate Badge Header */}
        <div className="mb-6 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 uppercase tracking-wide">
              Interview Report
            </span>
            {candidateName && (
              <span className="rounded-md bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                Candidate: <strong className="text-slate-900">{candidateName}</strong> {candidateEmail ? `(${candidateEmail})` : ""}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl break-words">
            {session.jobTitle}
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            {askedCount} of {session.questions.length} questions asked
            {session.flags.length > 0 && ` · ${session.flags.length} flagged moments`}
          </p>
        </div>

        {/* Candidate Selector Tabs for Multi-Candidate Sessions */}
        {candidateKeys.length > 1 && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs no-print">
            <p className="text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wide">
              Candidate Evaluation Dossiers ({candidateKeys.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {candidateKeys.map((k) => {
                const cData = candidateEvaluationsMap[k];
                const isCurrent = k === activeCandidateKey;
                const cDisplayName = cData?.candidateName || cData?.candidateEmail || k;
                return (
                  <Link
                    key={k}
                    href={`/r/${session.reportToken}?candidate=${encodeURIComponent(k)}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      isCurrent
                        ? "bg-brand-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <span>{cDisplayName}</span>
                    <span className="text-[10px] opacity-80">({cData?.overallScore ?? 0}/100)</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Decision + score */}
        <div className="card print-full mb-4 flex flex-col items-center gap-4 p-6 sm:flex-row sm:justify-between">
          <div
            className={`flex items-center gap-3 rounded-xl border px-5 py-3 ${meta.cls}`}
          >
            <meta.Icon className="h-7 w-7" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wide opacity-70">
                Decision
              </p>
              <p className="text-2xl font-bold">{meta.label}</p>
            </div>
          </div>
          <div className="text-center sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Overall score
            </p>
            <p className="text-4xl font-bold text-slate-900">
              {overallScore}
              <span className="text-lg text-slate-400">/100</span>
            </p>
          </div>
        </div>

        {/* Rationale */}
        {hireRationale && hireRationale.trim() !== "" && (
          <div className="card print-full mb-4 p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Rationale / Interviewer Notes
            </h2>
            <p className="mt-2 text-slate-700 whitespace-pre-line">{hireRationale}</p>
          </div>
        )}

        {/* Flagged moments */}
        {session.flags.length > 0 && (
          <div className="card print-full mb-4 p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
              <Flag className="h-4 w-4 text-amber-500 animate-pulse" />
              Flagged moments
            </h2>
            <div className="mt-3 space-y-2.5">
              {session.flags.map((f) => (
                <div key={f.id} className="flex items-start gap-3 border-t border-slate-100 pt-2.5 first:border-0 first:pt-0">
                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-xs font-semibold font-mono text-amber-700 select-none">
                    {formatMs(f.timestampMs)}
                  </span>
                  <p className="text-sm text-slate-700">
                    {f.label || "Flagged moment"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Score breakdown chart */}
        {chartData.some((d) => d.score > 0) && (
          <div className="card print-full mb-4 p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Score breakdown
            </h2>
            <ScoreChart data={chartData} />
            <div className="mt-4 space-y-3">
              {RUBRIC_DIMENSIONS.map((d) => {
                const dimScore = dims?.[d.key]?.score ?? 0;
                const reasoning = dims?.[d.key]?.reasoning;
                if (dimScore === 0 && !reasoning) return null;
                return (
                  <div key={d.key} className="border-t border-slate-100 pt-3 first:border-0 first:pt-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-800">
                        {d.label}
                      </span>
                      <span className="text-sm font-semibold text-slate-600">
                        {dimScore}/100
                      </span>
                    </div>
                    {reasoning && reasoning !== "—" && (
                      <p className="mt-0.5 text-sm text-slate-500">{reasoning}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Strengths & gaps */}
        {((strengths && strengths.length > 0) || (gaps && gaps.length > 0)) && (
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            {strengths && strengths.length > 0 && (
              <div className="card print-full p-6">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-green-700">
                  Strengths
                </h2>
                <ul className="space-y-1.5">
                  {strengths.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-600" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {gaps && gaps.length > 0 && (
              <div className="card print-full p-6">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-red-700">
                  Gaps
                </h2>
                <ul className="space-y-1.5">
                  {gaps.map((g, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-700">
                      <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-500" />
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Candidate feedback */}
        {((candidateFeedback && candidateFeedback.trim() !== "") ||
          (improvementSuggestions && improvementSuggestions.length > 0)) && (
          <div className="card print-full mb-4 border-brand-100 bg-brand-50/40 p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-700">
              Candidate feedback
            </h2>
            {candidateFeedback && <p className="mt-2 text-slate-700">{candidateFeedback}</p>}
            {improvementSuggestions && improvementSuggestions.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-medium text-slate-700">
                  Suggested improvements
                </h3>
                <ul className="mt-1.5 space-y-1.5">
                  {improvementSuggestions.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-600">
                      <span className="text-brand-500">→</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        <p className="pb-8 text-center text-xs text-slate-400">
          Generated by Grevya · Interview IQ{rawEval.model ? ` · ${rawEval.model}` : ""}. This
          report is shareable via its secret link.
        </p>
      </div>
    </main>
  );
}

function formatMs(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
