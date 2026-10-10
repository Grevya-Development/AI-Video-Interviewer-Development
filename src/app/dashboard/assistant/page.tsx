import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { AiInterviewChatbot } from "@/components/dashboard/AiInterviewChatbot";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?role=hr");
  if (user.role === "CANDIDATE") redirect("/candidate/dashboard");

  return (
    <div className="h-[calc(100dvh-57px)] w-full flex flex-col bg-[#FAF9F6] dark:bg-[#0B0F17] overflow-hidden">
      {/* Top subtle back breadcrumb */}
      <div className="px-4 py-2 border-b border-[#E8E4DD]/70 dark:border-slate-800/70 bg-[#FAF9F6] dark:bg-[#0B0F17] flex items-center justify-between shrink-0">
        <Link
          href="/dashboard/create"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors group"
        >
          <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Create Options</span>
        </Link>
        <span className="text-[11px] font-semibold text-stone-400 dark:text-slate-500">
          AI Conversational Architect
        </span>
      </div>

      {/* ChatGPT-style Full Chat Canvas */}
      <div className="flex-1 w-full overflow-hidden">
        <AiInterviewChatbot currentUserEmail={user.email} />
      </div>
    </div>
  );
}
