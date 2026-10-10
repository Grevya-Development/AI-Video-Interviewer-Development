import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";

const addSchema = z.object({
  token: z.string().min(1, "Token or code is required"),
});

// POST /api/candidate/sessions — Link a candidate to an interview session
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = addSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid token or code" }, { status: 400 });
    }

    let token = parsed.data.token.trim();
    if (token.includes("/join/")) {
      const parts = token.split("/join/");
      token = parts[1]?.split("?")[0]?.split("/")[0] || token;
    }

    // Find the session by candidateToken or id
    let session: any = null;
    try {
      const rows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM "Session" WHERE "candidateToken" = $1 OR "id" = $1 LIMIT 1`,
        token
      );
      if (rows && rows.length > 0) session = rows[0];
    } catch {
      session = await prisma.session.findFirst({
        where: {
          OR: [{ candidateToken: token }, { id: token }],
        },
      });
    }

    if (!session) {
      return NextResponse.json(
        { error: "Interview session not found with the provided link or code" },
        { status: 404 }
      );
    }

    // Check email whitelist if configured
    if (session.allowedEmails && session.allowedEmails.trim()) {
      const list = String(session.allowedEmails)
        .split(/[\n,;]+/)
        .map((e: string) => e.trim().toLowerCase())
        .filter(Boolean);
      const userEmail = (user.email || "").trim().toLowerCase();
      if (list.length > 0 && !list.includes(userEmail)) {
        return NextResponse.json(
          { error: "Your email address is not authorized for this interview session" },
          { status: 403 }
        );
      }
    }

    // Check if participant already linked
    let existingParticipant: any = null;
    try {
      const pRows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM "Participant" WHERE "sessionId" = $1 AND "email" = $2 LIMIT 1`,
        session.id,
        user.email
      );
      if (pRows && pRows.length > 0) existingParticipant = pRows[0];
    } catch {
      existingParticipant = await prisma.participant.findFirst({
        where: { sessionId: session.id, email: user.email },
      });
    }

    const candidateDisplayName = user.name || user.email.split("@")[0] || "Candidate";
    const initialAdmitted = !Boolean(session.requireAdmit);

    if (!existingParticipant) {
      try {
        await prisma.$queryRawUnsafe(
          `INSERT INTO "Participant" ("id", "sessionId", "role", "displayName", "email", "admitted", "identity", "joinedAt")
           VALUES (gen_random_uuid()::text, $1, 'CANDIDATE'::"Role", $2, $3, $4, $5, NOW())`,
          session.id,
          candidateDisplayName,
          user.email,
          initialAdmitted,
          `candidate-${session.id}-${user.id}`
        );
      } catch {
        await prisma.participant.create({
          data: {
            sessionId: session.id,
            role: "CANDIDATE",
            displayName: candidateDisplayName,
            email: user.email,
            admitted: initialAdmitted,
            identity: `candidate-${session.id}-${user.id}`,
            joinedAt: new Date(),
          },
        });
      }
    }

    revalidatePath("/candidate/dashboard");

    return NextResponse.json({
      success: true,
      message: "Interview added to your dashboard",
      session: {
        id: session.id,
        jobTitle: session.jobTitle,
        scheduledAt: session.scheduledAt,
        status: session.status,
        candidateToken: session.candidateToken,
      },
    });
  } catch (err: any) {
    console.error("[POST /api/candidate/sessions] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to add interview session" },
      { status: 500 }
    );
  }
}

// GET /api/candidate/sessions — Retrieve candidate's meetings
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sessions = await prisma.session.findMany({
      where: {
        OR: [
          {
            participants: {
              some: {
                email: { equals: user.email, mode: "insensitive" },
              },
            },
          },
          {
            allowedEmails: {
              contains: user.email,
              mode: "insensitive",
            },
          },
        ],
      },
      include: {
        _count: {
          select: { questions: true, participants: true },
        },
      },
      orderBy: {
        scheduledAt: "asc",
      },
    });

    return NextResponse.json({ sessions });
  } catch (err: any) {
    console.error("[GET /api/candidate/sessions] Error:", err);
    return NextResponse.json(
      { error: "Failed to fetch candidate sessions" },
      { status: 500 }
    );
  }
}
