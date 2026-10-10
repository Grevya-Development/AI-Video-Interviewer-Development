import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";

const instantSchema = z.object({
  jobTitle: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = instantSchema.safeParse(body);
    const jobTitle = parsed.success && parsed.data.jobTitle?.trim()
      ? parsed.data.jobTitle.trim()
      : "Instant Technical Interview";

    const defaultQuestions = [
      "Could you introduce yourself and walk through your most relevant technical experience?",
      "Describe a challenging technical problem you solved recently. What trade-offs did you make?",
      "How do you ensure reliability, testing, and clean architecture in your daily development?",
    ];

    // 1. Create session in Prisma
    const session = await prisma.session.create({
      data: {
        jobTitle,
        jobDescription: "Ad-hoc live technical assessment with real-time WebRTC audio/video.",
        ownerId: user.id,
        status: "LIVE",
        startedAt: new Date(),
        durationMinutes: null,
        maxCandidates: null,
        requireAdmit: false,
        allowedEmails: null,
        screenShareRequirement: "OPTIONAL",
        cameraRequirement: "MANDATORY",
        micRequirement: "MANDATORY",
        fullscreenRequirement: "NOT_ALLOWED",
        questions: {
          create: defaultQuestions.map((text, order) => ({
            text,
            order,
          })),
        },
        participants: {
          create: [
            {
              role: "HR",
              displayName: user.name || "HR Recruiter",
            },
            {
              role: "CANDIDATE",
              displayName: "Candidate",
            },
          ],
        },
      },
      select: {
        id: true,
        roomName: true,
        candidateToken: true,
        reportToken: true,
      },
    });

    return NextResponse.json({
      sessionId: session.id,
      roomName: session.roomName,
      candidateToken: session.candidateToken,
      reportToken: session.reportToken,
    });
  } catch (err: any) {
    console.error("[POST /api/sessions/instant] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to create instant interview" },
      { status: 500 }
    );
  }
}
