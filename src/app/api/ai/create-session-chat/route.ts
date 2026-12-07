import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateGeminiInterviewPlan } from "@/lib/gemini";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || !Array.isArray(body.messages)) {
      return NextResponse.json(
        { error: "Invalid request. 'messages' array is required." },
        { status: 400 }
      );
    }

    // Fetch HR recruiter emails to prevent whitelisting them
    let hrEmails: string[] = [];
    try {
      const hrUsers = await prisma.user.findMany({
        where: { role: "HR" },
        select: { email: true },
      });
      hrEmails = hrUsers.map((u) => u.email.toLowerCase().trim());
    } catch {
      if (user.email) hrEmails = [user.email.toLowerCase().trim()];
    }

    const result = await generateGeminiInterviewPlan(
      body.messages,
      user.email,
      hrEmails
    );

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("[POST /api/ai/create-session-chat] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
