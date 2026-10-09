import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { DashboardHeader } from "@/components/DashboardHeader";
import { NewSessionForm } from "@/components/NewSessionForm";

export default async function NewSessionPage({
  searchParams,
}: {
  searchParams?: {
    title?: string;
    desc?: string;
    duration?: string;
    questions?: string;
  };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=hr");
  if (user.role === "CANDIDATE") redirect("/candidate/dashboard");

  const initialQuestions = searchParams?.questions
    ? searchParams.questions
        .split("|||")
        .map((q) => q.trim())
        .filter(Boolean)
    : undefined;

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 pb-12 sm:pb-16">
      <main className="mx-auto max-w-2xl px-6 py-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-4"
        >
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">New interview</h1>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
          Define the role and the questions you want to cover.
        </p>
        <NewSessionForm
          initialJobTitle={searchParams?.title || ""}
          initialJobDescription={searchParams?.desc || ""}
          initialDuration={searchParams?.duration || ""}
          initialQuestions={initialQuestions}
        />
      </main>
    </div>
  );
}
