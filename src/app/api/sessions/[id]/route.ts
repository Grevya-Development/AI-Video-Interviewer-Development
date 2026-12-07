import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { RoomServiceClient } from "livekit-server-sdk";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function authorizedSession(id: string, user: { id: string; email?: string | null }) {
  const userEmail = (user.email || "").toLowerCase().trim();
  try {
    const s = await prisma.session.findFirst({
      where: {
        id,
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
      select: { id: true, ownerId: true, roomName: true, coHostEmails: true },
    });
    return s;
  } catch {
    return null;
  }
}

// GET /api/sessions/:id — full session detail for owner or co-host.
export async function GET(
  _req: Request,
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
    include: {
      questions: { orderBy: { order: "asc" } },
      participants: true,
      flags: { orderBy: { timestampMs: "asc" } },
      evaluation: true,
    },
  });

  if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ session });
}

const patchSchema = z.object({
  status: z.enum(["DRAFT", "LIVE", "ENDED"]).optional(),
  maxCandidates: z.number().int().min(0).max(1000).nullable().optional(),
  requireAdmit: z.boolean().optional(),
  allowedEmails: z.string().nullable().optional(),
  screenShareRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  cameraRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  micRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
  fullscreenRequirement: z.enum(["MANDATORY", "OPTIONAL", "NOT_ALLOWED"]).optional(),
});

// PATCH /api/sessions/:id — update status (start/end interview) or host settings.
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const isAuthorized = await authorizedSession(params.id, user);
    if (!isAuthorized) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
    }

    const {
      status,
      maxCandidates,
      requireAdmit,
      allowedEmails,
      screenShareRequirement,
      cameraRequirement,
      micRequirement,
      fullscreenRequirement,
    } = parsed.data;

    const normalizedMaxCandidates =
      maxCandidates !== undefined
        ? maxCandidates !== null && maxCandidates > 0
          ? maxCandidates
          : null
        : undefined;

    const updates: string[] = ['"updatedAt" = NOW()'];
    const values: any[] = [];
    let idx = 1;

    if (normalizedMaxCandidates !== undefined) {
      updates.push(`"maxCandidates" = $${idx++}`);
      values.push(normalizedMaxCandidates);
    }
    if (requireAdmit !== undefined) {
      updates.push(`"requireAdmit" = $${idx++}`);
      values.push(requireAdmit);
    }
    if (allowedEmails !== undefined) {
      updates.push(`"allowedEmails" = $${idx++}`);
      values.push(allowedEmails);
    }
    if (screenShareRequirement !== undefined) {
      updates.push(`"screenShareRequirement" = $${idx++}`);
      values.push(screenShareRequirement);
    }
    if (cameraRequirement !== undefined) {
      updates.push(`"cameraRequirement" = $${idx++}`);
      values.push(cameraRequirement);
    }
    if (micRequirement !== undefined) {
      updates.push(`"micRequirement" = $${idx++}`);
      values.push(micRequirement);
    }
    if (fullscreenRequirement !== undefined) {
      updates.push(`"fullscreenRequirement" = $${idx++}`);
      values.push(fullscreenRequirement);
    }
    if (status) {
      updates.push(`"status" = $${idx++}::"SessionStatus"`);
      values.push(status);
      if (status === "LIVE") {
        updates.push(`"startedAt" = COALESCE("startedAt", NOW())`);
      } else if (status === "ENDED") {
        updates.push(`"endedAt" = NOW()`);
      }
    }

    values.push(params.id);
    const sql = `UPDATE "Session" SET ${updates.join(", ")} WHERE "id" = $${idx}`;
    await prisma.$executeRawUnsafe(sql, ...values);

    let session: any = null;
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM "Session" WHERE "id" = $1 LIMIT 1`,
      params.id
    );
    session = rows[0] || { id: params.id };

  if (status === "ENDED") {
    const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";
    const httpUrl = wsUrl.replace(/^ws/, "http");
    if (httpUrl && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
      try {
        const svc = new RoomServiceClient(
          httpUrl,
          process.env.LIVEKIT_API_KEY,
          process.env.LIVEKIT_API_SECRET,
        );
        const rooms = await svc.listRooms([session.roomName]);
        if (rooms && rooms.length > 0) {
          try {
            await svc.deleteRoom(session.roomName);
          } catch (err) {
            console.error("Failed to delete LiveKit room:", err);
          }
        }
      } catch {
        // Silently ignore list rooms error if room is not found
      }
    }
  }

  revalidatePath("/dashboard");

    return NextResponse.json({ session });
  } catch (err: any) {
    console.error("Error in PATCH /api/sessions/[id]:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to update session" },
      { status: 500 }
    );
  }
}

// DELETE /api/sessions/:id
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const session = await authorizedSession(params.id, user);
  if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || "";
  const httpUrl = wsUrl.replace(/^ws/, "http");
  if (httpUrl && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET) {
    try {
      const svc = new RoomServiceClient(
        httpUrl,
        process.env.LIVEKIT_API_KEY,
        process.env.LIVEKIT_API_SECRET,
      );
      const rooms = await svc.listRooms([session.roomName]);
      if (rooms && rooms.length > 0) {
        try {
          await svc.deleteRoom(session.roomName);
        } catch (err) {
          console.error("Failed to delete LiveKit room:", err);
        }
      }
    } catch {
      // Silently ignore list rooms error if room is not found
    }
  }

  await prisma.session.delete({ where: { id: params.id } });

  revalidatePath("/dashboard");

  return NextResponse.json({ success: true });
}
