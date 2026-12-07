import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { sendCandidateInviteEmail, sendCoHostInviteEmail } from "@/lib/email";
import { formatScheduledDateTime } from "@/lib/format";

const createSchema = z.object({
  jobTitle: z.string().min(1, "Job title is required").max(200),
  jobDescription: z.string().min(1, "Job description is required"),
  durationMinutes: z.union([z.number().int().positive().max(480), z.literal(0)]).nullable().optional(),
  maxCandidates: z.union([z.number().int().positive().max(100), z.literal(0)]).nullable().optional(),
  requireAdmit: z.boolean().optional(),
  allowedEmails: z.string().nullable().optional(),
  coHostEmails: z.string().nullable().optional(),
  screenShareRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  cameraRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  micRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  fullscreenRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  scheduledAt: z.string().nullable().optional(),
  questions: z.array(z.string()).optional().default([]),
});

// GET /api/sessions — list the current HR user's sessions (owned or co-hosted).
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userEmail = (user.email || "").toLowerCase().trim();
  const sessions = await prisma.session.findMany({
    where: {
      OR: [
        { ownerId: user.id },
        { coHostEmails: { contains: userEmail, mode: "insensitive" } },
        {
          participants: {
            some: {
              email: { equals: userEmail, mode: "insensitive" },
              role: "HR",
            },
          },
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { questions: true } },
      evaluation: { select: { decision: true, overallScore: true } },
    },
  });

  return NextResponse.json({ sessions });
}

// POST /api/sessions — create a new interview session.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    const errorDetails = parsed.error.flatten();
    const firstField = Object.keys(errorDetails.fieldErrors)[0];
    const firstMessage = firstField ? errorDetails.fieldErrors[firstField as keyof typeof errorDetails.fieldErrors]?.[0] : undefined;
    return NextResponse.json(
      {
        error: firstMessage ? `${firstField}: ${firstMessage}` : "Invalid input parameters",
        details: errorDetails,
      },
      { status: 400 },
    );
  }

  const {
    jobTitle,
    jobDescription,
    durationMinutes,
    maxCandidates,
    requireAdmit,
    allowedEmails,
    coHostEmails,
    screenShareRequirement,
    cameraRequirement,
    micRequirement,
    fullscreenRequirement,
    scheduledAt,
    questions,
  } = parsed.data;

  // Parse scheduledAt date if provided
  let scheduledDate: Date | null = null;
  if (scheduledAt) {
    const parsedDate = new Date(scheduledAt);
    if (!isNaN(parsedDate.getTime())) {
      scheduledDate = parsedDate;
    }
  }

  // Parse candidate emails
  const candidateEmailList = (allowedEmails || "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // Parse co-host emails
  const coHostEmailList = (coHostEmails || "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // Validate allowedEmails: Prevent adding recruiter or host's own email to candidate whitelist
  if (candidateEmailList.length > 0) {
    if (user.email && candidateEmailList.includes(user.email.toLowerCase())) {
      return NextResponse.json(
        { error: "You cannot add your own email address to the candidate whitelist." },
        { status: 400 },
      );
    }
  }

  const cleanedQuestions = (questions || [])
    .map((text) => text.trim())
    .filter(Boolean);

  // Build initial participants list
  const initialParticipants: any[] = [
    { role: "HR", displayName: user.name ?? "Interviewer", email: user.email },
  ];

  // Add candidate participants if emails provided
  if (candidateEmailList.length > 0) {
    candidateEmailList.forEach((email) => {
      initialParticipants.push({
        role: "CANDIDATE",
        displayName: email.split("@")[0],
        email,
        admitted: !Boolean(requireAdmit),
      });
    });
  }

  // Add co-host HR participants
  if (coHostEmailList.length > 0) {
    coHostEmailList.forEach((email) => {
      if (email !== user.email?.toLowerCase()) {
        initialParticipants.push({
          role: "HR",
          displayName: email.split("@")[0],
          email,
          admitted: true,
        });
      }
    });
  }

  try {
    const session = await prisma.session.create({
      data: {
        jobTitle,
        jobDescription,
        durationMinutes: durationMinutes && durationMinutes > 0 ? durationMinutes : null,
        maxCandidates: maxCandidates && maxCandidates > 0 ? maxCandidates : null,
        requireAdmit: requireAdmit ?? false,
        allowedEmails: candidateEmailList.length > 0 ? candidateEmailList.join(", ") : null,
        coHostEmails: coHostEmailList.length > 0 ? coHostEmailList.join(", ") : null,
        screenShareRequirement: screenShareRequirement ?? "OPTIONAL",
        cameraRequirement: cameraRequirement ?? "MANDATORY",
        micRequirement: micRequirement ?? "MANDATORY",
        fullscreenRequirement: fullscreenRequirement ?? "MANDATORY",
        scheduledAt: scheduledDate,
        ownerId: user.id,
        questions: {
          create: cleanedQuestions.map((text, i) => ({ text, order: i })),
        },
        participants: {
          create: initialParticipants,
        },
      },
      include: { questions: true },
    });

    const origin = process.env.NEXT_PUBLIC_APP_URL || (req.headers.get("origin") ?? "http://localhost:3000");

    // Automatically send candidate invite emails asynchronously
    if (candidateEmailList.length > 0) {
      const joinUrl = `${origin}/join/${session.candidateToken}`;
      const scheduledAtFormatted = formatScheduledDateTime(session.scheduledAt);
      candidateEmailList.forEach((email) => {
        sendCandidateInviteEmail({
          candidateEmail: email,
          jobTitle: session.jobTitle,
          scheduledAtFormatted,
          joinUrl,
          durationMinutes: session.durationMinutes,
          hostName: user.name || user.email,
        }).catch((e) => console.error(`Failed to send invite to candidate ${email}:`, e));
      });
    }

    // Automatically send co-host invite emails asynchronously
    if (coHostEmailList.length > 0) {
      const hostUrl = `${origin}/interview/${session.id}`;
      const scheduledAtFormatted = formatScheduledDateTime(session.scheduledAt);
      coHostEmailList.forEach((email) => {
        sendCoHostInviteEmail({
          coHostEmail: email,
          jobTitle: session.jobTitle,
          scheduledAtFormatted,
          hostUrl,
          hostName: user.name || user.email,
        }).catch((e) => console.error(`Failed to send invite to co-host ${email}:`, e));
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/candidate/dashboard");

    return NextResponse.json({ session }, { status: 201 });
  } catch (err: any) {
    console.error("[api/sessions] Creation error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to create session in database" },
      { status: 500 },
    );
  }
}
