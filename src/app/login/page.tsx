import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { Brand } from "@/components/Brand";
import { GrevyaStripe } from "@/components/GrevyaStripe";

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string; message?: string; role?: string };
}) {
  const isCandidate = searchParams.role?.toLowerCase() === "candidate";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] dark:bg-[#0B0F17] px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 flex justify-center group">
          <Brand size="lg" />
        </Link>

        <div className="card rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm overflow-hidden relative">
          <div className="absolute top-0 inset-x-0">
            <GrevyaStripe />
          </div>

          <div className="mb-6 pt-2">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {isCandidate ? "Candidate Access Portal" : "Recruiter Portal Sign In"}
            </h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              {isCandidate
                ? "Sign in to access your assigned video interviews or enter with an invite code."
                : "Sign in to create sessions, manage question rubrics, and inspect AI scores."}
            </p>
          </div>

          <AuthForm
            mode="login"
            next={searchParams.next}
            error={searchParams.error}
            message={searchParams.message}
            defaultRole={isCandidate ? "CANDIDATE" : "HR"}
          />
        </div>
      </div>
    </main>
  );
}
