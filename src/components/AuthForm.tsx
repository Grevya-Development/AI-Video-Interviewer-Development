"use client";

import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signIn, signUp, requestPasswordReset, type AuthState } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/client";
import {
  Eye,
  EyeOff,
  Building2,
  GraduationCap,
  KeyRound,
  ArrowRight,
  Sparkles,
} from "lucide-react";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary w-full" disabled={pending}>
      {pending ? "Please wait…" : label}
    </button>
  );
}

export function AuthForm({
  mode,
  next,
  error,
  message,
  defaultRole = "HR",
}: {
  mode: "login" | "signup";
  next?: string;
  error?: string;
  message?: string;
  defaultRole?: "HR" | "CANDIDATE";
}) {
  const router = useRouter();
  const [role, setRole] = useState<"HR" | "CANDIDATE">(defaultRole);
  const [inviteCode, setInviteCode] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const action = mode === "login" ? signIn : signUp;
  const [state, formAction] = useFormState<AuthState, FormData>(
    action,
    undefined,
  );
  const [resetState, resetFormAction] = useFormState<AuthState, FormData>(
    requestPasswordReset,
    undefined,
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [canClear, setCanClear] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Sync role when defaultRole changes
  useEffect(() => {
    if (defaultRole) {
      setRole(defaultRole);
    }
  }, [defaultRole]);

  const handleGoogleSignIn = async () => {
    try {
      setIsGoogleLoading(true);
      const supabase = createClient();
      const origin = window.location.origin;
      const defaultDest = role === "CANDIDATE" ? "/candidate/dashboard" : "/dashboard";
      const destination =
        next && (role === "CANDIDATE" ? !next.startsWith("/dashboard") && !next.startsWith("/interview") : !next.startsWith("/candidate"))
          ? next
          : defaultDest;
      const redirectPath = `/auth/confirm?next=${encodeURIComponent(
        destination,
      )}&role=${role.toLowerCase()}`;
      const redirectTo = `${origin}${redirectPath}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        setIsGoogleLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to initialize Google Sign In");
      setIsGoogleLoading(false);
    }
  };

  // Direct join handler for candidates with an invite code or link
  const handleDirectJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    const cleaned = inviteCode.trim();
    if (!cleaned) {
      setInviteError("Please enter an interview code or invite link.");
      return;
    }

    // If candidate pasted a full URL, extract the token / ID
    let token = cleaned;
    if (cleaned.includes("/join/")) {
      const parts = cleaned.split("/join/");
      token = parts[1]?.split("?")[0]?.split("/")[0] || cleaned;
    }

    router.push(`/join/${encodeURIComponent(token)}`);
  };

  // Sync error/message prop to local state and clear URL parameters
  useEffect(() => {
    if (error || message) {
      if (error) setErrorMsg(error);
      if (message) setSuccessMsg(message);

      const url = new URL(window.location.href);
      url.searchParams.delete("error");
      url.searchParams.delete("message");
      window.history.replaceState({}, "", url.pathname + url.search);
    }
  }, [error, message]);

  // Sync formState error to local state
  useEffect(() => {
    if (state?.error) {
      setErrorMsg(state.error);
    }
  }, [state]);

  // Sync resetState success/error to local state
  useEffect(() => {
    if (resetState?.error) {
      setErrorMsg(resetState.error);
      setSuccessMsg(null);
    } else if (resetState?.success) {
      setSuccessMsg(resetState.success);
      setErrorMsg(null);
    }
  }, [resetState]);

  // Allow clearing of message notifications only after a 3-second delay from mount (ignores immediate autofills)
  useEffect(() => {
    const timer = setTimeout(() => {
      setCanClear(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const handleInputChange = () => {
    if (canClear) {
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  };

  const toggleForgotPassword = (val: boolean) => {
    setIsForgotPassword(val);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  if (isForgotPassword) {
    return (
      <form action={resetFormAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="reset-email">
            {role === "HR" ? "Work email" : "Candidate email"}
          </label>
          <input
            id="reset-email"
            name="email"
            type="email"
            required
            className="input"
            placeholder={role === "HR" ? "you@company.com" : "candidate@email.com"}
            onKeyDown={handleInputChange}
            onPaste={handleInputChange}
          />
        </div>

        {successMsg && (
          <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
            {successMsg}
          </p>
        )}

        {errorMsg && (
          <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {errorMsg}
          </p>
        )}

        <SubmitButton label="Send reset link" />

        <p className="text-center text-xs text-stone-500">
          <button
            type="button"
            onClick={() => toggleForgotPassword(false)}
            className="text-[#02A4EF] font-semibold hover:underline"
          >
            Back to sign in
          </button>
        </p>
      </form>
    );
  }

  const defaultNext = role === "CANDIDATE" ? "/candidate/dashboard" : "/dashboard";
  const redirectTarget =
    next && (role === "CANDIDATE" ? !next.startsWith("/dashboard") && !next.startsWith("/interview") : !next.startsWith("/candidate"))
      ? next
      : defaultNext;

  return (
    <div className="space-y-4">
      {/* 1. Dual Role Selector Switcher */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-stone-100 dark:bg-slate-800 border border-[#E5E0D8] dark:border-slate-700">
        <button
          type="button"
          onClick={() => {
            setRole("HR");
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            role === "HR"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Building2 className={`h-4 w-4 ${role === "HR" ? "text-[#02A4EF]" : "text-stone-400 dark:text-slate-500"}`} />
          <span>HR / Recruiter</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRole("CANDIDATE");
            setErrorMsg(null);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            role === "CANDIDATE"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <GraduationCap className={`h-4 w-4 ${role === "CANDIDATE" ? "text-[#80BA01]" : "text-stone-400 dark:text-slate-500"}`} />
          <span>Candidate</span>
        </button>
      </div>

      {/* Role Context Helper Banner */}
      <div className="rounded-xl border border-[#E8E4DD] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-800/50 p-2.5 text-center text-[11px] text-stone-600 dark:text-slate-300">
        {role === "HR" ? (
          <span className="flex items-center justify-center gap-1.5 font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-[#02A4EF]" />
            HR Portal: Manage interviews, questions & AI evaluation dossiers
          </span>
        ) : (
          <span className="flex items-center justify-center gap-1.5 font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-[#80BA01]" />
            Candidate Portal: Access assigned interviews & run device checks
          </span>
        )}
      </div>

      {/* Candidate Direct Join Option (for login mode) */}
      {role === "CANDIDATE" && mode === "login" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950 mb-1">
            <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
            <span>Have an Interview Code or Link?</span>
          </div>
          <p className="text-[11px] text-emerald-800 mb-2.5">
            Join your scheduled room directly without logging in:
          </p>
          <form onSubmit={handleDirectJoin} className="flex gap-2">
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(e.target.value);
                setInviteError(null);
              }}
              placeholder="Paste code (e.g. cmv0kr...) or link"
              className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-stone-400 outline-none focus:ring-2 focus:ring-emerald-400/30"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-xs font-bold transition-all shadow-xs shrink-0"
            >
              <span>Join</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </form>
          {inviteError && (
            <p className="mt-1.5 text-[11px] font-medium text-red-600">{inviteError}</p>
          )}
        </div>
      )}

      {successMsg && (
        <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
          {successMsg}
        </p>
      )}

      {errorMsg && (
        <p className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
          {errorMsg}
        </p>
      )}

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isGoogleLoading}
        className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-white hover:bg-stone-50 text-slate-800 text-xs font-bold transition-all shadow-2xs hover:shadow active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isGoogleLoading ? (
          <div className="h-4 w-4 border-2 border-slate-300 border-t-[#02A4EF] rounded-full animate-spin" />
        ) : (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span>
          {mode === "login"
            ? `Sign in with Google (${role === "HR" ? "Recruiter" : "Candidate"})`
            : `Sign up with Google (${role === "HR" ? "Recruiter" : "Candidate"})`}
        </span>
      </button>

      <div className="relative my-3 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#E8E4DD]" />
        </div>
        <div className="relative bg-white px-3 text-[10px] uppercase tracking-wider text-stone-400 font-bold">
          or continue with email
        </div>
      </div>

      {/* Main Email Form */}
      <form action={formAction} className="space-y-3.5">
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="next" value={redirectTarget} />

        {mode === "signup" && (
          <div>
            <label className="label" htmlFor="name">
              Full Name
            </label>
            <input
              id="name"
              name="name"
              required
              className="input"
              placeholder={role === "HR" ? "Alex Rivera (Recruiter)" : "Jordan Smith (Candidate)"}
              onKeyDown={handleInputChange}
              onPaste={handleInputChange}
            />
          </div>
        )}

        <div>
          <label className="label" htmlFor="email">
            {role === "HR" ? "Work Email" : "Candidate Email"}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="input"
            placeholder={role === "HR" ? "you@company.com" : "you@email.com"}
            onKeyDown={handleInputChange}
            onPaste={handleInputChange}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="label mb-0" htmlFor="password">
              Password
            </label>
            {mode === "login" && (
              <button
                type="button"
                onClick={() => toggleForgotPassword(true)}
                className="text-xs font-semibold text-[#02A4EF] hover:underline"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              className="input pr-10"
              placeholder="••••••••"
              onKeyDown={handleInputChange}
              onPaste={handleInputChange}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-stone-400 hover:text-slate-700"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <SubmitButton
          label={
            mode === "login"
              ? `Sign in as ${role === "HR" ? "Recruiter" : "Candidate"}`
              : `Create ${role === "HR" ? "Recruiter" : "Candidate"} Account`
          }
        />

        <p className="text-center text-xs text-stone-500 pt-1">
          {mode === "login" ? (
            <>
              No account?{" "}
              <Link
                href={`/signup?role=${role.toLowerCase()}`}
                className="text-[#02A4EF] font-semibold hover:underline"
              >
                Sign up
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link
                href={`/login?role=${role.toLowerCase()}`}
                className="text-[#02A4EF] font-semibold hover:underline"
              >
                Sign in
              </Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
