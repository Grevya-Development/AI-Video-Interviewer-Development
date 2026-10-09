"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export type AuthState = {
  error?: string;
  success?: string;
  timestamp?: number;
} | undefined;

export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    return { error: "Email is required.", timestamp: Date.now() };
  }

  const requestHeaders = headers();
  const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  const supabase = createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/dashboard/reset-password`,
  });

  if (error) return { error: error.message, timestamp: Date.now() };

  return {
    success: "A password reset link has been sent to your email.",
    timestamp: Date.now(),
  };
}

export async function updatePassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");

  if (!password || password.length < 6) {
    return {
      error: "Password must be at least 6 characters.",
      timestamp: Date.now(),
    };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) return { error: error.message, timestamp: Date.now() };

  redirect("/dashboard?message=" + encodeURIComponent("Password updated successfully."));
}

export async function signIn(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "HR").toUpperCase() === "CANDIDATE" ? "CANDIDATE" : "HR";
  const rawNext = formData.get("next");
  const defaultNext = role === "CANDIDATE" ? "/candidate/dashboard" : "/dashboard";
  let next = defaultNext;
  if (rawNext && typeof rawNext === "string") {
    if (role === "CANDIDATE" && (rawNext === "/dashboard" || rawNext.startsWith("/dashboard") || rawNext.startsWith("/interview"))) {
      next = "/candidate/dashboard";
    } else if (role === "HR" && (rawNext === "/candidate" || rawNext.startsWith("/candidate"))) {
      next = "/dashboard";
    } else {
      next = rawNext;
    }
  }

  if (!email) {
    return { error: "Email is required.", timestamp: Date.now() };
  }
  if (!password) {
    return { error: "Password is required.", timestamp: Date.now() };
  }

  // Enforce portal role boundary: Prevent HR accounts from logging into Candidate portal and vice versa
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });

  if (existingUser) {
    if (existingUser.role === "HR" && role === "CANDIDATE") {
      return {
        error: "This email is already registered as an HR / Recruiter account. You cannot log in as a candidate. Please sign in via the Recruiter portal.",
        timestamp: Date.now(),
      };
    }
    if (existingUser.role === "CANDIDATE" && role === "HR") {
      return {
        error: "This email is already registered as a Candidate account. You cannot log in as HR / Recruiter. Please sign in via the Candidate portal.",
        timestamp: Date.now(),
      };
    }
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: error.message, timestamp: Date.now() };

  // Set the active session role according to the portal tab the user signed into
  if (data?.user) {
    await supabase.auth.updateUser({
      data: { role },
    });

    await prisma.user.upsert({
      where: { authUserId: data.user.id },
      create: {
        authUserId: data.user.id,
        email: data.user.email ?? email,
        name:
          (data.user.user_metadata?.full_name as string) ||
          (data.user.user_metadata?.name as string) ||
          null,
        avatarUrl:
          (data.user.user_metadata?.avatar_url as string) ||
          (data.user.user_metadata?.picture as string) ||
          null,
        role: role as "HR" | "CANDIDATE",
      },
      update: {
        role: role as "HR" | "CANDIDATE",
      },
    });
  }

  redirect(next);
}

export async function signUp(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const role = String(formData.get("role") ?? "HR").toUpperCase() === "CANDIDATE" ? "CANDIDATE" : "HR";
  const defaultNext = role === "CANDIDATE" ? "/candidate/dashboard" : "/dashboard";
  const rawNext = formData.get("next");
  let next = defaultNext;
  if (rawNext && typeof rawNext === "string") {
    if (role === "CANDIDATE" && (rawNext === "/dashboard" || rawNext.startsWith("/dashboard") || rawNext.startsWith("/interview"))) {
      next = "/candidate/dashboard";
    } else if (role === "HR" && (rawNext === "/candidate" || rawNext.startsWith("/candidate"))) {
      next = "/dashboard";
    } else {
      next = rawNext;
    }
  }

  if (!name) {
    return { error: "Name is required.", timestamp: Date.now() };
  }

  // Enforce portal role boundary: Prevent HR accounts from signing up as Candidate and vice versa
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });

  if (existingUser) {
    if (existingUser.role === "HR" && role === "CANDIDATE") {
      return {
        error: "This email is already registered as an HR / Recruiter account. Please sign in via the Recruiter portal.",
        timestamp: Date.now(),
      };
    }
    if (existingUser.role === "CANDIDATE" && role === "HR") {
      return {
        error: "This email is already registered as a Candidate account. Please sign in via the Candidate portal.",
        timestamp: Date.now(),
      };
    }
    return {
      error: "An account with this email already exists. Please sign in.",
      timestamp: Date.now(),
    };
  }

  // Check if an existing confirmed account exists in auth.users
  const existingAuthUsers = await prisma.$queryRaw<any[]>`
    SELECT id FROM auth.users WHERE LOWER(email) = ${email} AND email_confirmed_at IS NOT NULL LIMIT 1
  `;

  if (existingAuthUsers.length > 0) {
    return {
      error: "An account with this email already exists. Please sign in.",
      timestamp: Date.now(),
    };
  }

  const requestHeaders = headers();
  const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  const supabase = createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, role },
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}&role=${role.toLowerCase()}`,
    },
  });

  if (error) return { error: error.message, timestamp: Date.now() };

  // If email confirmation is disabled (session is immediately set):
  if (data?.session && data.user) {
    await prisma.user.upsert({
      where: { authUserId: data.user.id },
      create: {
        authUserId: data.user.id,
        email: data.user.email ?? email,
        name: name,
        avatarUrl: null,
        role: role as "HR" | "CANDIDATE",
      },
      update: {
        role: role as "HR" | "CANDIDATE",
      },
    });
  }

  // If email confirmation is enabled (no session exists yet), redirect to login with a success message
  if (!data?.session) {
    const loginQuery = role === "CANDIDATE" ? "role=candidate&" : "";
    redirect(
      `/login?${loginQuery}message=${encodeURIComponent(
        "A verification link has been sent to your email. Please check your inbox.",
      )}`,
    );
  }

  // If email confirmation is disabled (common in self-host), session is set.
  redirect(next);
}
