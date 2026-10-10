import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createLiveKitToken } from "@/lib/livekit";

const schema = z.object({
  // Provide exactly one of these.
  sessionId: z.string().optional(), // HR path (requires auth)
  candidateToken: z.string().optional(), // candidate path (public)
});

/**
 * Mint a LiveKit join token.
 * - HR: pass { sessionId }, must be the authenticated owner.
 * - Candidate: pass { candidateToken } (the secret link token), no auth.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });

    const { sessionId, candidateToken } = parsed.data;

    if (candidateToken) {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json(
          { error: "Authentication required. Please sign in as a candidate to join." },
          { status: 401 }
        );
      }

      let session: any = null;
      try {
        const rows = await prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM "Session" WHERE "candidateToken" = $1 OR "id" = $1 LIMIT 1`,
          candidateToken
        );
        if (rows && rows.length > 0) session = rows[0];
      } catch {
        session = await prisma.session.findUnique({
          where: { candidateToken },
        }).catch(() => null);
      }

      if (!session) {
        return NextResponse.json({ error: "Invalid link" }, { status: 404 });
      }

      const candidateDisplayName = user.name || user.email.split("@")[0] || "Candidate";
      const isRequireAdmit = Boolean(session.requireAdmit);
      const initialAdmitted = !isRequireAdmit;
      const identity = `candidate-${session.id}-${user.id}`;

      let participant: any = null;
      try {
        const pRows = await prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM "Participant" WHERE "sessionId" = $1 AND "role" = 'CANDIDATE' AND "email" = $2 LIMIT 1`,
          session.id,
          user.email
        );
        if (pRows && pRows.length > 0) participant = pRows[0];
      } catch {
        participant = await prisma.participant.findFirst({
          where: { sessionId: session.id, role: "CANDIDATE", email: user.email },
        }).catch(() => null);
      }

      if (!participant) {
        try {
          const inserted = await prisma.$queryRawUnsafe<any[]>(
            `INSERT INTO "Participant" ("id", "sessionId", "role", "displayName", "email", "admitted", "identity", "joinedAt")
             VALUES (gen_random_uuid()::text, $1, 'CANDIDATE'::"Role", $2, $3, $4, $5, NOW())
             RETURNING *`,
            session.id,
            candidateDisplayName,
            user.email,
            initialAdmitted,
            identity
          );
          participant = inserted[0];
        } catch {
          participant = await prisma.participant.create({
            data: {
              sessionId: session.id,
              role: "CANDIDATE",
              displayName: candidateDisplayName,
              email: user.email,
              admitted: initialAdmitted,
              identity,
              joinedAt: new Date(),
            },
          }).catch(async () => {
            return await prisma.participant.create({
              data: {
                sessionId: session.id,
                role: "CANDIDATE",
                displayName: candidateDisplayName,
                email: user.email,
              },
            });
          });
        }
      } else {
        const shouldAdmit = initialAdmitted;
        try {
          await prisma.$executeRawUnsafe(
            `UPDATE "Participant" 
             SET "displayName" = $1, "email" = $2, "admitted" = $3, "identity" = $4, "joinedAt" = NOW() 
             WHERE "id" = $5`,
            candidateDisplayName,
            user.email,
            shouldAdmit,
            identity,
            participant.id
          );
          participant.admitted = shouldAdmit;
        } catch {
          await prisma.participant.update({
            where: { id: participant.id },
            data: {
              displayName: candidateDisplayName,
              email: user.email,
              admitted: shouldAdmit,
              identity,
              joinedAt: new Date(),
            },
          }).catch(() => {});
        }
      }

      const isAdmitted = initialAdmitted;

      const token = await createLiveKitToken({
        roomName: session.roomName,
        identity,
        name: candidateDisplayName,
        metadata: JSON.stringify({
          role: "CANDIDATE",
          email: user.email,
          admitted: isAdmitted,
          displayName: candidateDisplayName,
        }),
      });

      return NextResponse.json({
        token,
        url: process.env.NEXT_PUBLIC_LIVEKIT_URL,
        roomName: session.roomName,
        identity,
        role: "CANDIDATE",
        admitted: isAdmitted,
        requireAdmit: isRequireAdmit,
      });
    }

    // HR path.
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!sessionId)
      return NextResponse.json({ error: "sessionId required" }, { status: 400 });

    let session: any = null;
    try {
      const rows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM "Session" WHERE "id" = $1 AND "ownerId" = $2 LIMIT 1`,
        sessionId,
        user.id
      );
      if (rows && rows.length > 0) session = rows[0];
    } catch {
      session = await prisma.session.findFirst({
        where: { id: sessionId, ownerId: user.id },
      }).catch(() => null);
    }

    if (!session)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const identity = `hr-${session.id}`;

    let participant: any = null;
    try {
      const pRows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM "Participant" WHERE "sessionId" = $1 AND "role" = 'HR' LIMIT 1`,
        session.id
      );
      if (pRows && pRows.length > 0) participant = pRows[0];
    } catch {
      participant = await prisma.participant.findFirst({
        where: { sessionId: session.id, role: "HR" },
      }).catch(() => null);
    }

    if (!participant) {
      try {
        await prisma.$executeRawUnsafe(
          `INSERT INTO "Participant" ("id", "sessionId", "role", "displayName", "identity", "joinedAt", "admitted")
           VALUES (gen_random_uuid()::text, $1, 'HR'::"Role", $2, $3, NOW(), true)`,
          session.id,
          user.name ?? "Interviewer",
          identity
        );
      } catch {
        await prisma.participant.create({
          data: {
            sessionId: session.id,
            role: "HR",
            displayName: user.name ?? "Interviewer",
            identity,
            joinedAt: new Date(),
          },
        }).catch(() => {});
      }
    } else {
      try {
        await prisma.$executeRawUnsafe(
          `UPDATE "Participant" SET "identity" = $1, "joinedAt" = NOW() WHERE "id" = $2`,
          identity,
          participant.id
        );
      } catch {
        await prisma.participant.update({
          where: { id: participant.id },
          data: { identity, joinedAt: new Date() },
        }).catch(() => {});
      }
    }

    const token = await createLiveKitToken({
      roomName: session.roomName,
      identity,
      name: user.name ?? "Interviewer",
      metadata: JSON.stringify({ role: "HR", avatarUrl: user.avatarUrl ?? null }),
    });

    return NextResponse.json({
      token,
      url: process.env.NEXT_PUBLIC_LIVEKIT_URL,
      roomName: session.roomName,
      identity,
      role: "HR",
    });
  } catch (err: any) {
    console.error("Error in POST /api/livekit/token:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to mint token" },
      { status: 500 }
    );
  }
}
