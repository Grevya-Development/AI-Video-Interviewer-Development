import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { transcribeAudio } from "@/lib/transcribe";

export const maxDuration = 60;

const WHISPER_HALLUCINATIONS = new Set([
  "thank you", "thank you.", "thank you very much.",
  "thanks for watching", "thanks for watching.",
  "you", "you.", "yeah", "yeah.", "bye", "bye.",
  "subtitles by", "subscribe", "please subscribe",
  "oh", "oh.", "uh", "uh.", "um", "um."
]);

function isHallucination(val: string): boolean {
  const clean = val.toLowerCase().trim().replace(/[.,!?]/g, "");
  return WHISPER_HALLUCINATIONS.has(clean) || clean.length <= 1;
}

/**
 * POST /api/transcribe
 * Accepts EITHER:
 * 1. JSON: { text, sessionId, startMs, endMs, candidateToken } (from Browser Web Speech API)
 * 2. FormData: audio Blob, sessionId, startMs, endMs, candidateToken (from Audio fallback)
 */
export async function POST(req: Request) {
  let text: string = "";
  let sessionId: string = "";
  let candidateToken: string | null = null;
  let startMs: number = 0;
  let endMs: number = 0;
  let audioBlob: Blob | null = null;

  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      const body = await req.json();
      text = typeof body.text === "string" ? body.text.trim() : "";
      sessionId = String(body.sessionId ?? "");
      candidateToken = body.candidateToken ? String(body.candidateToken) : null;
      startMs = Number(body.startMs ?? 0);
      endMs = Number(body.endMs ?? 0);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
  } else {
    try {
      const form = await req.formData();
      const formText = form.get("text");
      if (typeof formText === "string" && formText.trim()) {
        text = formText.trim();
      } else {
        const audio = form.get("audio");
        if (audio instanceof Blob) audioBlob = audio;
      }
      sessionId = String(form.get("sessionId") ?? "");
      candidateToken = form.get("candidateToken")
        ? String(form.get("candidateToken"))
        : null;
      startMs = Number(form.get("startMs") ?? 0);
      endMs = Number(form.get("endMs") ?? 0);
    } catch {
      return NextResponse.json({ error: "Invalid FormData" }, { status: 400 });
    }
  }

  if (!sessionId || (!text && !audioBlob)) {
    return NextResponse.json(
      { error: "Missing sessionId or text/audio" },
      { status: 400 }
    );
  }

  // Resolve speaker role from credential
  let speakerRole: "HR" | "CANDIDATE";
  let session;

  if (candidateToken) {
    session = await prisma.session.findFirst({
      where: { id: sessionId, candidateToken },
    });
    if (!session) {
      return NextResponse.json({ error: "Invalid candidate token" }, { status: 403 });
    }
    speakerRole = "CANDIDATE";
  } else {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userEmail = (user.email || "").toLowerCase().trim();
    session = await prisma.session.findFirst({
      where: {
        id: sessionId,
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
    });
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    speakerRole = "HR";
  }

  // If audio blob was supplied instead of direct text, transcribe via Whisper
  if (!text && audioBlob) {
    try {
      const filename = (audioBlob as any).name || "chunk.webm";
      text = await transcribeAudio(audioBlob, filename);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Transcription failed";
      if (!message.includes("429")) {
        console.warn("[/api/transcribe]", message);
      }
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  if (!text || isHallucination(text)) {
    return NextResponse.json({ segment: null });
  }

  const participant = await prisma.participant.findFirst({
    where: { sessionId: session.id, role: speakerRole },
  });

  const segment = await prisma.transcriptSegment.create({
    data: {
      sessionId: session.id,
      speakerRole,
      speakerName: participant?.displayName ?? (speakerRole === "HR" ? "Interviewer" : "Candidate"),
      text,
      startMs,
      endMs: endMs > startMs ? endMs : startMs + 2000,
    },
  });

  return NextResponse.json({ segment });
}
