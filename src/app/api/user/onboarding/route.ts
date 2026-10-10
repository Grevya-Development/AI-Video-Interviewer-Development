import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { firstName, lastName } = body;

    const trimmedFirst = typeof firstName === "string" ? firstName.trim() : "";
    const trimmedLast = typeof lastName === "string" ? lastName.trim() : "";

    if (!trimmedFirst || !trimmedLast) {
      return NextResponse.json(
        { error: "Please enter both your first name and last name." },
        { status: 400 }
      );
    }

    const fullName = `${trimmedFirst} ${trimmedLast}`;

    // 1. Update in Prisma DB
    const updatedUser = await prisma.user.upsert({
      where: { authUserId: authUser.id },
      create: {
        authUserId: authUser.id,
        email: authUser.email ?? "",
        name: fullName,
        avatarUrl:
          (authUser.user_metadata?.avatar_url as string) ||
          (authUser.user_metadata?.picture as string) ||
          null,
        role:
          (authUser.user_metadata?.role?.toUpperCase() as "HR" | "CANDIDATE") ||
          "CANDIDATE",
      },
      update: {
        name: fullName,
      },
    });

    // 2. Clear needs_onboarding flag and save names in Supabase user_metadata
    try {
      await supabase.auth.updateUser({
        data: {
          first_name: trimmedFirst,
          last_name: trimmedLast,
          full_name: fullName,
          name: fullName,
          needs_onboarding: false,
        },
      });
    } catch (metaErr) {
      console.warn("Could not sync metadata to Supabase auth:", metaErr);
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
      },
    });
  } catch (err: any) {
    console.error("Onboarding error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to save profile." },
      { status: 500 }
    );
  }
}
