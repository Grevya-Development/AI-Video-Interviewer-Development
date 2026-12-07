import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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

  const hrUsers = await prisma.user.findMany({
    where: { role: "HR" },
    select: { email: true },
  });
  const hrEmails = hrUsers.map((u) => u.email.toLowerCase()).filter(Boolean);

  const initialQuestions = searchParams?.questions
    ? searchParams.questions
        .split("|||")
        .map((q) => q.trim())
        .filter(Boolean)
    : undefined;

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 pb-16">
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Create Interview Session
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Configure your role context, interview duration, questions, proctoring guardrails, and room capacity.
            </p>
          </div>
        </div>

        <NewSessionForm
          initialJobTitle={searchParams?.title || ""}
          initialJobDescription={searchParams?.desc || ""}
          initialDuration={searchParams?.duration || ""}
          initialQuestions={initialQuestions}
          currentUserEmail={user.email}
          hrEmails={hrEmails}
        />
      </main>
    </div>
  );
}
