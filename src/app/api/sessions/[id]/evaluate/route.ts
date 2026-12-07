import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { chatCompletion, LLM_MODEL } from "@/lib/llm";
import { RUBRIC_DIMENSIONS, type EvaluationPayload } from "@/lib/rubric";
import { sendCandidateResultEmail } from "@/lib/email";

// Coerce arbitrary parsed JSON into a Prisma-acceptable JSON input value.
function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

export const maxDuration = 120;

function buildPrompt(
  session: {
    jobTitle: string;
    jobDescription: string;
    questions: { text: string; status: string; note: string | null }[];
    transcript: { speakerRole: string; speakerName: string; text: string; startMs: number }[];
    flags: { timestampMs: number; label: string | null }[];
  },
  targetCandidate?: { name?: string; email?: string } | null,
) {
  const transcriptText = session.transcript
    .map(
      (s) =>
        `[${msToClock(s.startMs)}] ${s.speakerRole === "HR" ? `Interviewer (${s.speakerName})` : `Candidate (${s.speakerName})`}: ${s.text}`,
    )
    .join("\n");

  const questionsText = session.questions
    .map(
      (q) =>
        `- (${q.status}) ${q.text}${q.note ? ` [HR note: ${q.note}]` : ""}`,
    )
    .join("\n");

  const flagsText = session.flags.length
    ? session.flags
        .map((f) => `- [${msToClock(f.timestampMs)}] ${f.label ?? "flagged moment"}`)
        .join("\n")
    : "(none)";

  const rubricText = RUBRIC_DIMENSIONS.map(
    (d) => `- ${d.key}: ${d.description}`,
  ).join("\n");

  const candidateTargetDirective = targetCandidate?.name
    ? `\n\nTARGET CANDIDATE BEING EVALUATED: "${targetCandidate.name}" ${targetCandidate.email ? `(${targetCandidate.email})` : ""}\nFocus your evaluation STRICTLY on the responses, depth of knowledge, code solutions, and communication provided by candidate "${targetCandidate.name}". If there are multiple speakers in the transcript, isolate "${targetCandidate.name}"'s specific answers.\n`
    : "";

  return `You are an impartial senior hiring panelist. Evaluate the candidate using ONLY evidence from the transcript. Be fair, specific, and cite behavior.
${candidateTargetDirective}
JOB TITLE: ${session.jobTitle}

JOB DESCRIPTION:
${session.jobDescription}

INTERVIEW QUESTIONS (and whether they were asked):
${questionsText}

HR-FLAGGED MOMENTS:
${flagsText}

FULL TRANSCRIPT (speaker-labeled, timestamped):
${transcriptText || "(no transcript captured)"}

SCORING RUBRIC (score each 0-100):
${rubricText}

Return a STRICT JSON object with EXACTLY these keys:
{
  "decision": "HIRE" | "HOLD" | "REJECT",
  "overall_score": <integer 0-100>,
  "dimension_scores": {
    ${RUBRIC_DIMENSIONS.map((d) => `"${d.key}": { "score": <0-100>, "reasoning": "<1-2 sentences citing the transcript>" }`).join(",\n    ")}
  },
  "hire_rationale": "<2-3 sentence summary of why this decision>",
  "strengths": ["<short phrase>", ...],
  "gaps": ["<short phrase>", ...],
  "candidate_feedback": "<one constructive paragraph the candidate will read>",
  "improvement_suggestions": ["<actionable suggestion>", ...]
}
Output ONLY the JSON object.`;
}

function msToClock(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// POST /api/sessions/:id/evaluate — run the end-of-interview AI decision.
export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const reqBody = await req.json().catch(() => ({}));
    const targetCandidateName = reqBody?.candidateName || reqBody?.displayName;
    const targetCandidateEmail = reqBody?.candidateEmail || reqBody?.email;

    const userEmail = (user.email || "").toLowerCase().trim();
    const session = await prisma.session.findFirst({
      where: {
        id: params.id,
        OR: [
          { ownerId: user.id },
          ...(userEmail
            ? [
                { coHostEmails: { contains: userEmail, mode: "insensitive" as const } },
                { participants: { some: { email: { equals: userEmail, mode: "insensitive" as const }, role: "HR" as const } } },
              ]
            : []),
        ],
      },
      include: {
        questions: { orderBy: { order: "asc" } },
        transcript: { orderBy: { startMs: "asc" } },
        flags: { orderBy: { timestampMs: "asc" } },
        participants: true,
      },
    });
    if (!session) {
      return NextResponse.json({ error: "Interview session not found" }, { status: 404 });
    }

    if (!session.transcript || session.transcript.length === 0) {
      return NextResponse.json(
        {
          error:
            "No interview transcript was captured for this session. AI analysis requires candidate responses to evaluate. You can review and score the candidate manually on the right.",
        },
        { status: 400 }
      );
    }

    const prompt = buildPrompt(session, {
      name: targetCandidateName,
      email: targetCandidateEmail,
    });

    let raw: string;
    try {
      raw = await chatCompletion(
        [
          {
            role: "system",
            content:
              "You are a rigorous, unbiased hiring evaluator. You always respond with valid JSON only.",
          },
          { role: "user", content: prompt },
        ],
        { temperature: 0.2, maxTokens: 2500, json: true },
      );
    } catch (llmErr: any) {
      console.error("AI Evaluation LLM error:", llmErr);
      let errMsg = llmErr.message || "Failed to communicate with AI evaluation service.";
      if (errMsg.includes("401") || errMsg.includes("Invalid API Key")) {
        errMsg =
          "AI service authentication failed (Invalid API Key). Please check LLM_API_KEY in your server environment.";
      } else if (errMsg.includes("429")) {
        errMsg = "AI service rate limit exceeded. Please wait a moment and try again.";
      } else if (errMsg.includes("model_not_found")) {
        errMsg = "AI model not found. Please check LLM_MODEL in your server environment.";
      }
      return NextResponse.json({ error: errMsg }, { status: 502 });
    }

    let parsed: EvaluationPayload;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { error: "Model returned invalid format. Please try again.", raw },
        { status: 502 },
      );
    }

    const evaluation = await prisma.evaluationResult.upsert({
      where: { sessionId: session.id },
      create: {
        sessionId: session.id,
        decision: parsed.decision,
        overallScore: clampScore(parsed.overall_score),
        dimensionScores: asJson(parsed.dimension_scores),
        hireRationale: parsed.hire_rationale,
        strengths: parsed.strengths ?? [],
        gaps: parsed.gaps ?? [],
        candidateFeedback: parsed.candidate_feedback,
        improvementSuggestions: parsed.improvement_suggestions ?? [],
        rawModelOutput: asJson(parsed),
        model: LLM_MODEL,
      },
      update: {
        decision: parsed.decision,
        overallScore: clampScore(parsed.overall_score),
        dimensionScores: asJson(parsed.dimension_scores),
        hireRationale: parsed.hire_rationale,
        strengths: parsed.strengths ?? [],
        gaps: parsed.gaps ?? [],
        candidateFeedback: parsed.candidate_feedback,
        improvementSuggestions: parsed.improvement_suggestions ?? [],
        rawModelOutput: asJson(parsed),
        model: LLM_MODEL,
      },
    });

    // Mark the session ended if it wasn't already.
    if (session.status !== "ENDED") {
      await prisma.session.update({
        where: { id: session.id },
        data: { status: "ENDED", endedAt: session.endedAt ?? new Date() },
      });
    }

    revalidatePath("/dashboard");

    return NextResponse.json({
      evaluation,
      reportUrl: `/r/${session.reportToken}`,
    });
  } catch (err: any) {
    console.error("Evaluation POST uncaught error:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred during evaluation." },
      { status: 500 }
    );
  }
}

// PUT /api/sessions/:id/evaluate — save custom/manual HR evaluation.
export async function PUT(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userEmail = (user.email || "").toLowerCase().trim();
    const session = await prisma.session.findFirst({
      where: {
        id: params.id,
        OR: [
          { ownerId: user.id },
          { coHostEmails: { contains: userEmail, mode: "insensitive" } },
          { participants: { some: { email: { equals: userEmail, mode: "insensitive" }, role: "HR" } } },
        ],
      },
      include: {
        participants: true,
      },
    });
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const body = await req.json();
    const {
      decision,
      overallScore,
      hireRationale,
      strengths,
      gaps,
      candidateFeedback,
      dimensionScores,
      improvementSuggestions,
      shareWithCandidate,
      candidateEmail,
      candidateName,
      participantId,
    } = body;

    const validDecision = ["HIRE", "HOLD", "REJECT"].includes(decision)
      ? decision
      : "HOLD";

    const isShared = Boolean(shareWithCandidate);
    const candidateKey = (candidateEmail || participantId || candidateName || "default").toLowerCase().trim();

    const existingEval = await prisma.evaluationResult.findUnique({
      where: { sessionId: session.id },
    });
    const existingMap = (existingEval?.candidateEvaluations as Record<string, any>) || {};

    const currentCandidateRecord = {
      candidateEmail: candidateEmail || null,
      candidateName: candidateName || null,
      participantId: participantId || null,
      decision: validDecision,
      overallScore: clampScore(overallScore),
      dimensionScores,
      hireRationale: hireRationale || "",
      strengths: Array.isArray(strengths) ? strengths : [],
      gaps: Array.isArray(gaps) ? gaps : [],
      candidateFeedback: candidateFeedback || "",
      improvementSuggestions: Array.isArray(improvementSuggestions) ? improvementSuggestions : [],
      shareWithCandidate: isShared,
      updatedAt: new Date().toISOString(),
    };

    const nextMap = {
      ...existingMap,
      [candidateKey]: currentCandidateRecord,
    };

    const evaluation = await prisma.evaluationResult.upsert({
      where: { sessionId: session.id },
      create: {
        sessionId: session.id,
        decision: validDecision,
        overallScore: clampScore(overallScore),
        dimensionScores: asJson(dimensionScores || {}),
        hireRationale: hireRationale || "",
        strengths: Array.isArray(strengths) ? strengths : [],
        gaps: Array.isArray(gaps) ? gaps : [],
        candidateFeedback: candidateFeedback || "",
        improvementSuggestions: Array.isArray(improvementSuggestions)
          ? improvementSuggestions
          : [],
        shareWithCandidate: isShared,
        candidateEmail: candidateEmail || null,
        candidateName: candidateName || null,
        candidateEvaluations: asJson(nextMap),
        model: "HR Manual Evaluation",
      },
      update: {
        decision: validDecision,
        overallScore: clampScore(overallScore),
        ...(dimensionScores ? { dimensionScores: asJson(dimensionScores) } : {}),
        hireRationale: hireRationale || "",
        strengths: Array.isArray(strengths) ? strengths : [],
        gaps: Array.isArray(gaps) ? gaps : [],
        candidateFeedback: candidateFeedback || "",
        shareWithCandidate: isShared,
        candidateEmail: candidateEmail || null,
        candidateName: candidateName || null,
        candidateEvaluations: asJson(nextMap),
        ...(improvementSuggestions
          ? { improvementSuggestions: Array.isArray(improvementSuggestions) ? improvementSuggestions : [] }
          : {}),
      },
    });

    if (session.status !== "ENDED") {
      await prisma.session.update({
        where: { id: session.id },
        data: { status: "ENDED", endedAt: session.endedAt ?? new Date() },
      });
    }

    // If HR enabled sharing with candidate, dispatch email
    if (isShared) {
      const candidateEmails: string[] = [];
      if (candidateEmail && candidateEmail.trim()) {
        candidateEmails.push(candidateEmail.trim().toLowerCase());
      } else {
        session.participants.forEach((p) => {
          if (p.role === "CANDIDATE" && p.email && !candidateEmails.includes(p.email.toLowerCase())) {
            candidateEmails.push(p.email.toLowerCase());
          }
        });

        if (session.allowedEmails) {
          session.allowedEmails
            .split(/[\s,;]+/)
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean)
            .forEach((e) => {
              if (!candidateEmails.includes(e)) candidateEmails.push(e);
            });
        }
      }

      const origin = process.env.NEXT_PUBLIC_APP_URL || (req.headers.get("origin") ?? "http://localhost:3000");
      const reportUrl = `${origin}/r/${session.reportToken}`;

      candidateEmails.forEach((cEmail) => {
        sendCandidateResultEmail({
          candidateEmail: cEmail,
          jobTitle: session.jobTitle,
          decision: validDecision,
          overallScore: clampScore(overallScore),
          candidateFeedback: candidateFeedback || "",
          strengths: Array.isArray(strengths) ? strengths : [],
          gaps: Array.isArray(gaps) ? gaps : [],
          reportUrl,
        }).catch((err: any) => console.error(`Failed to send result email to ${cEmail}:`, err));
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/candidate/dashboard");

    return NextResponse.json({
      evaluation,
      reportUrl: `/r/${session.reportToken}`,
    });
  } catch (err: any) {
    console.error("Evaluation PUT uncaught error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to save evaluation." },
      { status: 500 }
    );
  }
}

function clampScore(n: number) {
  return Math.max(0, Math.min(100, Math.round(n || 0)));
}
