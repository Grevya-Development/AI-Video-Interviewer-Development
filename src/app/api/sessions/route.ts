import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createSchema = z.object({
  jobTitle: z.string().min(1, "Job title is required").max(200),
  jobDescription: z.string().min(1, "Job description is required"),
  durationMinutes: z.union([z.number().int().positive().max(480), z.literal(0)]).nullable().optional(),
  maxCandidates: z.union([z.number().int().positive().max(100), z.literal(0)]).nullable().optional(),
  requireAdmit: z.boolean().optional(),
  allowedEmails: z.string().nullable().optional(),
  screenShareRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  cameraRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  micRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  fullscreenRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  scheduledAt: z.string().nullable().optional(),
  questions: z.array(z.string()).optional().default([]),
});

// GET /api/sessions — list the current HR user's sessions.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sessions = await prisma.session.findMany({
    where: { ownerId: user.id },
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

  // Validate allowedEmails: Prevent adding recruiter or host's own email
  if (allowedEmails) {
    const emailList = allowedEmails
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (user.email && emailList.includes(user.email.toLowerCase())) {
      return NextResponse.json(
        { error: "You cannot add your own email address to the candidate whitelist." },
        { status: 400 },
      );
    }

    const hrUsers = await prisma.user.findMany({
      where: { role: "HR", email: { in: emailList } },
      select: { email: true },
    });

    if (hrUsers.length > 0) {
      return NextResponse.json(
        {
          error: `You cannot add recruiter/HR emails (${hrUsers.map((u) => u.email).join(", ")}) to the candidate whitelist.`,
        },
        { status: 400 },
      );
    }
  }

  const cleanedQuestions = (questions || [])
    .map((text) => text.trim())
    .filter(Boolean);

  try {
    let session;
    try {
      session = await prisma.session.create({
        data: {
          jobTitle,
          jobDescription,
          durationMinutes: durationMinutes && durationMinutes > 0 ? durationMinutes : null,
          maxCandidates: maxCandidates && maxCandidates > 0 ? maxCandidates : null,
          requireAdmit: requireAdmit ?? false,
          allowedEmails: allowedEmails ?? null,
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
            create: [
              { role: "HR", displayName: user.name ?? "Interviewer" },
              { role: "CANDIDATE", displayName: "Candidate" },
            ],
          },
        },
        include: { questions: true },
      });
    } catch (primaryErr: any) {
      if (
        primaryErr?.message?.includes("Unknown argument") ||
        primaryErr?.message?.includes("requireAdmit") ||
        primaryErr?.message?.includes("allowedEmails") ||
        primaryErr?.message?.includes("scheduledAt")
      ) {
        console.warn("[api/sessions] Client schema mismatch; creating with base fields and applying SQL update...");
        // 2. Base create using only universal columns
        session = await prisma.session.create({
          data: {
            jobTitle,
            jobDescription,
            durationMinutes: durationMinutes && durationMinutes > 0 ? durationMinutes : null,
            maxCandidates: maxCandidates && maxCandidates > 0 ? maxCandidates : null,
            ownerId: user.id,
            questions: {
              create: cleanedQuestions.map((text, i) => ({ text, order: i })),
            },
            participants: {
              create: [
                { role: "HR", displayName: user.name ?? "Interviewer" },
                { role: "CANDIDATE", displayName: "Candidate" },
              ],
            },
          },
          include: { questions: true },
        });

        // 3. Update extra fields directly in PostgreSQL if columns exist
        try {
          await prisma.$executeRawUnsafe(
            `UPDATE "Session" SET 
              "requireAdmit" = COALESCE($1, false),
              "allowedEmails" = $2,
              "screenShareRequirement" = COALESCE($3, 'OPTIONAL'),
              "cameraRequirement" = COALESCE($4, 'MANDATORY'),
              "micRequirement" = COALESCE($5, 'MANDATORY'),
              "fullscreenRequirement" = COALESCE($6, 'MANDATORY'),
              "scheduledAt" = $7
            WHERE "id" = $8`,
            requireAdmit ?? false,
            allowedEmails ?? null,
            screenShareRequirement ?? "OPTIONAL",
            cameraRequirement ?? "MANDATORY",
            micRequirement ?? "MANDATORY",
            fullscreenRequirement ?? "MANDATORY",
            scheduledDate,
            session.id,
          );
        } catch (sqlErr) {
          console.warn("[api/sessions] Raw SQL update warning:", sqlErr);
        }
      } else {
        throw primaryErr;
      }
    }

    revalidatePath("/dashboard");

    return NextResponse.json({ session }, { status: 201 });
  } catch (err: any) {
    console.error("[api/sessions] Creation error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to create session in database" },
      { status: 500 },
    );
  }
}
