import Link from "next/link";
import { Plus } from "lucide-react";

export function DashboardHeaderActions({
  currentUserEmail,
}: {
  currentUserEmail?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Link
        href="/dashboard/create"
        className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] text-white px-5 sm:px-6 py-2.5 text-xs font-semibold transition-all shadow-xs active:scale-95 w-full sm:w-auto cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
        <span>New</span>
      </Link>
    </div>
  );
}

