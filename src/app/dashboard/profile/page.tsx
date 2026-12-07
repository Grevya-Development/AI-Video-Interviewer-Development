import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ProfileForm } from "@/components/ProfileForm";

export const metadata = {
  title: "Edit Profile · Grevya AI Interviewer",
};

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const isCandidate = user.role === "CANDIDATE";
  const backHref = isCandidate ? "/candidate/dashboard" : "/dashboard";
  const backLabel = isCandidate ? "Back to Candidate Portal" : "Back to Recruiter Dashboard";

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 py-10 px-4 sm:px-6 pb-12 sm:pb-16">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Your Profile</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage your personal details and how you appear in interviews.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#E5E0D8] dark:border-slate-800 shadow-sm p-6 sm:p-8">
          <ProfileForm
            currentUser={{
              email: user.email,
              name: user.name,
              avatarUrl: user.avatarUrl,
            }}
          />
        </div>
      </div>
    </div>
  );
}
