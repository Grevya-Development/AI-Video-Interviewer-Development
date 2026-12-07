import { redirect } from "next/navigation";

export default function CandidateLoginPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string; message?: string };
}) {
  const query = new URLSearchParams();
  query.set("role", "candidate");
  if (searchParams.next) query.set("next", searchParams.next);
  if (searchParams.error) query.set("error", searchParams.error);
  if (searchParams.message) query.set("message", searchParams.message);
  redirect(`/login?${query.toString()}`);
}
