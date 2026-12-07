import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const schema = z.object({
  timestampMs: z.number().int().nonnegative(),
  label: z.string().max(255).nullable().optional(),
  candidateToken: z.string().optional(),
});

// GET /api/sessions/:id/flags — list session flags
export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let flags: any[] = [];
  try {
    flags = await prisma.$queryRawUnsafe<any[]>(
      `SELECT * FROM "Flag" WHERE "sessionId" = $1 ORDER BY "timestampMs" ASC`,
      params.id
    );
  } catch {
    flags = await prisma.flag.findMany({
      where: { sessionId: params.id },
      orderBy: { timestampMs: "asc" },
    }).catch(() => []);
  }

  return NextResponse.json({ flags });
}

// POST /api/sessions/:id/flags — bookmark the current transcript timestamp or proctoring incident
export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  let sessionId = params.id;

  if (parsed.data.candidateToken) {
    let session: any = null;
    try {
      const rows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT "id" FROM "Session" WHERE "candidateToken" = $1 OR "id" = $1 LIMIT 1`,
        parsed.data.candidateToken
      );
      if (rows && rows.length > 0) session = rows[0];
    } catch {
      session = await prisma.session.findFirst({
        where: {
          OR: [
            { candidateToken: parsed.data.candidateToken },
            { id: parsed.data.candidateToken },
          ],
        },
        select: { id: true },
      }).catch(() => null);
    }
    if (!session || session.id !== params.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else {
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
      select: { id: true },
    }).catch(() => null);
    if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let flag: any = null;
  try {
    const inserted = await prisma.$queryRawUnsafe<any[]>(
      `INSERT INTO "Flag" ("id", "sessionId", "timestampMs", "label", "createdAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, NOW())
       RETURNING *`,
      sessionId,
      parsed.data.timestampMs,
      parsed.data.label ?? null
    );
    if (inserted && inserted.length > 0) flag = inserted[0];
  } catch {
    flag = await prisma.flag.create({
      data: {
        sessionId,
        timestampMs: parsed.data.timestampMs,
        label: parsed.data.label ?? null,
      },
    }).catch(() => null);
  }

  return NextResponse.json(
    { flag: flag || { sessionId, timestampMs: parsed.data.timestampMs, label: parsed.data.label } },
    { status: 201 }
  );
}
