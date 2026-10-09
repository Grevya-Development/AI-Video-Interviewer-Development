"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ArrowRight, Video } from "lucide-react";

export function CandidateCodeJoiner() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = code.trim();
    if (!cleaned) {
      setError("Please paste an interview code or invite link.");
      return;
    }

    let token = cleaned;
    if (cleaned.includes("/join/")) {
      const parts = cleaned.split("/join/");
      token = parts[1]?.split("?")[0]?.split("/")[0] || cleaned;
    }

    router.push(`/join/${encodeURIComponent(token)}`);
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
          If you received an interview invitation link via email or recruiter message, paste it below to jump directly into your room.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
            placeholder="Paste code (e.g. cmv0krjw...) or full link (https://.../join/...)"
            className="w-full rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 outline-none focus:border-[#02A4EF] focus:ring-2 focus:ring-[#02A4EF]/20 transition-all shadow-2xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-6 py-2.5 text-xs font-semibold transition-all shadow-xs active:scale-95 shrink-0"
          >
            <Video className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
            <span>Launch Room</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        {error && (
          <p className="mt-2 text-xs font-medium text-red-600 animate-in fade-in">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
