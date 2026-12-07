import { NextResponse } from "next/server";
import { z } from "zod";
import { RoomServiceClient } from "livekit-server-sdk";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const kickSchema = z.object({
  identity: z.string().min(1),
});

// POST /api/sessions/:id/kick — remove/eject a participant from the session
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

  const body = await req.json().catch(() => null);
  const parsed = kickSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { identity } = parsed.data;

  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";
  const httpUrl = wsUrl.replace(/^ws/, "http");
  if (httpUrl && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
    try {
      const svc = new RoomServiceClient(
        httpUrl,
        process.env.LIVEKIT_API_KEY,
        process.env.LIVEKIT_API_SECRET,
      );
      await svc.removeParticipant(session.roomName, identity);
    } catch (err) {
      console.warn("Could not remove participant via LiveKit server SDK:", err);
    }
  }

  return NextResponse.json({ success: true, kickedIdentity: identity });
}
