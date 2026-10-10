"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ArrowRight, Video, CalendarPlus, CheckCircle2, Loader2 } from "lucide-react";

export function CandidateCodeJoiner() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const cleanToken = (input: string) => {
    let token = input.trim();
    if (token.includes("/join/")) {
      const parts = token.split("/join/");
      token = parts[1]?.split("?")[0]?.split("/")[0] || token;
    }
    return token;
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const token = cleanToken(code);
    if (!token) {
      setError("Please paste an interview code or invite link.");
      return;
    }
    router.push(`/join/${encodeURIComponent(token)}`);
  };

  const handleAddToDashboard = async () => {
    setError(null);
    setSuccess(null);
    const token = cleanToken(code);
    if (!token) {
      setError("Please paste an interview code or invite link first.");
      return;
    }

    setIsAdding(true);
    try {
      const res = await fetch("/api/candidate/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add interview");
      }
      setSuccess(`Added "${data.session.jobTitle}" to your scheduled meetings.`);
      setCode("");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Failed to add interview session");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-7 shadow-2xs">
      <div className="max-w-2xl">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <KeyRound className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Have an Interview Invite Code or Link?
          </h2>
        </div>
        <p className="text-xs text-stone-500 dark:text-slate-400 mb-4">
          Paste your invite link or code to join immediately or save it to your scheduled meetings list.
        </p>

        <form onSubmit={handleLaunch} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            placeholder="Paste code (e.g. cmv0krjw...) or full link (https://.../join/...)"
            className="w-full rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 outline-none focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20 transition-all shadow-2xs"
          />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAddToDashboard}
              disabled={isAdding}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-800 hover:bg-stone-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-4 py-2.5 text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              title="Add to Scheduled List"
            >
              {isAdding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#02A4EF]" />
              ) : (
                <CalendarPlus className="h-3.5 w-3.5 text-[#02A4EF]" />
              )}
              <span>Add to Schedule</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-5 py-2.5 text-xs font-semibold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Video className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
              <span>Launch Room</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-2.5 text-xs font-medium text-red-600 animate-in fade-in">
            {error}
          </p>
        )}

        {success && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 animate-in fade-in">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{success}</span>
          </div>
        )}
      </div>
    </div>
  );
}

