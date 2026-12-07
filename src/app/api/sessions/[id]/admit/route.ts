import { NextResponse } from "next/server";
import { z } from "zod";
import { RoomServiceClient } from "livekit-server-sdk";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const admitSchema = z.object({
  identity: z.string().optional(),
  admitAll: z.boolean().optional(),
});

// POST /api/sessions/:id/admit — admit waiting candidate(s) into the session
export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
  }).catch(() => null);
  if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = admitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { identity, admitAll } = parsed.data;

  // 1. Update Database
  try {
    if (admitAll) {
      await prisma.$executeRawUnsafe(
        `UPDATE "Participant" SET "admitted" = true WHERE "sessionId" = $1 AND "role" = 'CANDIDATE'`,
        session.id
      );
    } else if (identity) {
      await prisma.$executeRawUnsafe(
        `UPDATE "Participant" SET "admitted" = true WHERE "sessionId" = $1 AND ("identity" = $2 OR "id" = $2 OR "email" = $2)`,
        session.id,
        identity
      );
    }
  } catch (dbErr) {
    console.warn("SQL fallback update in admit route:", dbErr);
    if (admitAll) {
      await prisma.participant.updateMany({
        where: { sessionId: session.id, role: "CANDIDATE" },
        data: { admitted: true },
      }).catch(() => {});
    } else if (identity) {
      await prisma.participant.updateMany({
        where: { sessionId: session.id, identity },
        data: { admitted: true },
      }).catch(() => {});
    }
  }

  // 2. Update LiveKit Server metadata for real-time room sync
  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";
  const httpUrl = wsUrl.replace(/^ws/, "http");
  if (httpUrl && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
    try {
      const svc = new RoomServiceClient(
        httpUrl,
        process.env.LIVEKIT_API_KEY,
        process.env.LIVEKIT_API_SECRET,
      );
      if (admitAll) {
        const liveParticipants = await svc.listParticipants(session.roomName).catch(() => []);
        for (const lp of liveParticipants) {
          try {
            const meta = lp.metadata ? JSON.parse(lp.metadata) : {};
            if (meta.role === "CANDIDATE") {
              meta.admitted = true;
              await svc.updateParticipant(session.roomName, lp.identity, JSON.stringify(meta)).catch(() => {});
            }
          } catch {
            /* ignore */
          }
        }
      } else if (identity) {
        const p = await svc.getParticipant(session.roomName, identity).catch(() => null);
        if (p) {
          const meta = p.metadata ? JSON.parse(p.metadata) : {};
          meta.admitted = true;
          await svc.updateParticipant(session.roomName, identity, JSON.stringify(meta)).catch(() => {});
        }
      }
    } catch (err) {
      console.warn("Could not update participant metadata via LiveKit server SDK:", err);
    }
  }

  return NextResponse.json({ success: true, admittedIdentity: identity, admitAll });
}
