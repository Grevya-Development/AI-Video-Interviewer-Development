import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getAppOrigin } from "@/lib/origin";

function getRedirectResponse(next: string, request: NextRequest) {
  const origin = getAppOrigin(request.headers);
  const nextUrl = new URL(next, origin);
  if (nextUrl.pathname === "/dashboard") {
    nextUrl.searchParams.set("verified", "true");
  }
  return NextResponse.redirect(nextUrl);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/dashboard";
  const requestedRole = searchParams.get("role")?.toUpperCase();
  const errorDescription =
    searchParams.get("error_description") || searchParams.get("error");

  const origin = getAppOrigin(request.headers);

  // If OAuth or Auth provider returned an error query parameter
  if (errorDescription) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(errorDescription)}`,
        origin,
      ),
    );
  }

  const supabase = createClient();

  // 1. If we have a PKCE authorization code (Google OAuth or email confirmation), exchange it for a session cookie
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.email) {
        const roleValue: "HR" | "CANDIDATE" =
          requestedRole === "CANDIDATE" ? "CANDIDATE" : "HR";

        // Check if user is already registered with a conflicting role
        const existingUser = await prisma.user.findFirst({
          where: { email: { equals: user.email, mode: "insensitive" } },
        });

        if (existingUser) {
          if (roleValue === "CANDIDATE" && existingUser.role === "HR") {
            await supabase.auth.signOut();
            const err = encodeURIComponent(
              "This Google account is already registered as an HR / Recruiter account. You cannot log in as a candidate. Please sign in via the Recruiter portal."
            );
            return NextResponse.redirect(new URL(`/login?role=candidate&error=${err}`, origin));
          }

          if (roleValue === "HR" && existingUser.role === "CANDIDATE") {
            await supabase.auth.signOut();
            const err = encodeURIComponent(
              "This Google account is already registered as a Candidate account. You cannot log in as HR / Recruiter. Please sign in via the Candidate portal."
            );
            return NextResponse.redirect(new URL(`/login?role=hr&error=${err}`, origin));
          }
        }

        const isFirstTime = !existingUser;

        // 1. Update Supabase auth user_metadata with the chosen role and onboarding flag
        await supabase.auth.updateUser({
          data: {
            role: roleValue,
            ...(isFirstTime ? { needs_onboarding: true } : {}),
          },
        });

        // 2. Upsert Prisma user record so active role is immediately updated in DB
        await prisma.user.upsert({
          where: { authUserId: user.id },
          create: {
            authUserId: user.id,
            email: user.email ?? "",
            name: null, // First-time Google signup will explicitly enter First and Last Name!
            avatarUrl:
              (user.user_metadata?.avatar_url as string) ||
              (user.user_metadata?.picture as string) ||
              null,
            role: roleValue,
          },
          update: {
            role: roleValue,
          },
        });

        const defaultDestination =
          requestedRole === "CANDIDATE" ? "/candidate/dashboard" : "/dashboard";
        let destination = defaultDestination;
        if (next && next !== "/dashboard" && next !== "/candidate/dashboard") {
          if (requestedRole === "CANDIDATE" && (next.startsWith("/dashboard") || next.startsWith("/interview"))) {
            destination = "/candidate/dashboard";
          } else if (requestedRole === "HR" && next.startsWith("/candidate")) {
            destination = "/dashboard";
          } else {
            destination = next;
          }
        }

        // If user is signing up for the first time via Google OAuth, ask for their First and Last Name
        if (isFirstTime) {
          const onboardingUrl = new URL(
            `/onboarding?next=${encodeURIComponent(destination)}`,
            origin
          );
          return NextResponse.redirect(onboardingUrl);
        }

        return getRedirectResponse(destination, request);
      }
    }
    console.error("exchangeCodeForSession error:", error);
  }

  // 2. If we have a token_hash and type (from direct OTP link), verify it
  if (token_hash && type) {
    // Check if the user is already authenticated
    const { data: { user: existingUser } } = await supabase.auth.getUser();
    if (existingUser) {
      return getRedirectResponse(next, request);
    }

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error) {
      return getRedirectResponse(next, request);
    }
    console.error("verifyOtp error:", error);

    // Check again in case verifyOtp set the session but returned a transient error
    const { data: { user: confirmedUser } } = await supabase.auth.getUser();
    if (confirmedUser) {
      return getRedirectResponse(next, request);
    }
  }

  // 3. Fallback: If they already have an active session, let them proceed
  const { data: { user: finalUser } } = await supabase.auth.getUser();
  if (finalUser) {
    return getRedirectResponse(next, request);
  }

  // Redirect to login page with an error parameter if verification fails
  return NextResponse.redirect(
    new URL("/login?error=Verification failed", origin),
  );
}
