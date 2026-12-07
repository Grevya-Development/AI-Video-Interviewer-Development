"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Brand } from "@/components/Brand";
import { GrevyaStripe } from "@/components/GrevyaStripe";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextTarget = searchParams.get("next") || "/candidate/dashboard";

  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState<string>("CANDIDATE");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadUser() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace(`/login?next=${encodeURIComponent(nextTarget)}`);
          return;
        }

        setEmail(user.email || "");
        setAvatarUrl(
          (user.user_metadata?.avatar_url as string) ||
            (user.user_metadata?.picture as string) ||
            null
        );

        const roleVal = (user.user_metadata?.role as string)?.toUpperCase() || "CANDIDATE";
        setRole(roleVal);

        // Prepopulate from Google metadata if available
        const given = (user.user_metadata?.given_name as string) || "";
        const family = (user.user_metadata?.family_name as string) || "";
        const fullName = (user.user_metadata?.full_name as string) || (user.user_metadata?.name as string) || "";

        if (given) {
          setFirstName(given);
        } else if (fullName) {
          const parts = fullName.trim().split(" ");
          setFirstName(parts[0] || "");
        }

        if (family) {
          setLastName(family);
        } else if (fullName) {
          const parts = fullName.trim().split(" ");
          if (parts.length > 1) {
            setLastName(parts.slice(1).join(" "));
          }
        }
      } catch (err) {
        console.warn("Could not load user in onboarding:", err);
      } finally {
        setInitialLoading(false);
      }
    }

    loadUser();
  }, [router, nextTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();

    if (!trimmedFirst) {
      setError("Please enter your first name.");
      return;
    }
    if (!trimmedLast) {
      setError("Please enter your last name.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/user/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: trimmedFirst,
          lastName: trimmedLast,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save name.");
      }

      // Route to destination
      const destination =
        nextTarget && nextTarget !== "/" ? nextTarget : role === "HR" ? "/dashboard" : "/candidate/dashboard";
      window.location.href = destination;
    } catch (err: any) {
      setError(err?.message || "An error occurred while saving your profile.");
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] dark:bg-[#0B0F17] px-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 text-[#02A4EF] animate-spin" />
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">Loading your profile...</p>
        </div>
      </main>
    );
  }

  const destinationLabel =
    nextTarget.startsWith("/join/") ? "Interview Room" : role === "HR" ? "Recruiter Dashboard" : "Candidate Portal";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] dark:bg-[#0B0F17] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Brand size="lg" />
        </div>

        <div className="card rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm overflow-hidden relative">
          <div className="absolute top-0 inset-x-0">
            <GrevyaStripe />
          </div>

          <div className="pt-2 mb-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#02A4EF]/10 border border-[#02A4EF]/25 text-[#0178B4] dark:text-[#38BDF8] text-[11px] font-bold mb-3">
              <Sparkles className="h-3 w-3" />
              <span>Step 1 of 1 · Account Setup</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Welcome! What's your name?
            </h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              Please enter your first and last name so interviewers and assessments recognize you.
            </p>
          </div>

          {/* User Account Strip */}
          {email && (
            <div className="mb-6 p-3 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={email}
                    className="h-8 w-8 rounded-full object-cover ring-1 ring-[#02A4EF]/30 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-[#02A4EF]/10 text-[#02A4EF] flex items-center justify-center font-bold text-xs shrink-0">
                    {email.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate" title={email}>
                    {email}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Google Authenticated</span>
                  </span>
                </div>
              </div>

              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#02A4EF]/10 text-[#0178B4] dark:text-[#38BDF8] border border-[#02A4EF]/20">
                {role === "HR" ? "Recruiter" : "Candidate"}
              </span>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 font-medium flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="firstName">
                  First Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="firstName"
                    type="text"
                    required
                    autoFocus
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Alex"
                    className="w-full rounded-xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-500 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="lastName">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="lastName"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Rivera"
                    className="w-full rounded-xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-500 px-3.5 py-2.5 text-sm outline-none transition focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20"
                  />
                </div>
              </div>
            </div>

            <p className="text-[11px] text-stone-400 dark:text-slate-500 pt-1">
              Your name will be visible on your interview cards, proctoring integrity badges, and evaluation transcripts.
            </p>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] text-white py-3 px-4 text-sm font-semibold transition-all shadow-sm hover:shadow active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>Continue to {destinationLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] dark:bg-[#0B0F17] px-4">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 text-[#02A4EF] animate-spin" />
            <p className="text-xs font-medium text-stone-500 dark:text-slate-400">Loading...</p>
          </div>
        </main>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
