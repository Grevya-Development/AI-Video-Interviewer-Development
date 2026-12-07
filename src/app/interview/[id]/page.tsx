import { redirect, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HrInterviewRoom } from "@/components/interview/HrInterviewRoom";

export const dynamic = "force-dynamic";

export default async function InterviewPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/interview/${params.id}`);

  const userEmail = (user.email || "").toLowerCase().trim();
  const session = await prisma.session.findFirst({
    where: {
      id: params.id,
      OR: [
        { ownerId: user.id },
        ...(userEmail
          ? [
              { coHostEmails: { contains: userEmail, mode: "insensitive" as const } },
              { participants: { some: { email: { equals: userEmail, mode: "insensitive" as const }, role: "HR" as const } } },
            ]
          : []),
      ],
    },
    include: {
      questions: { orderBy: { order: "asc" } },
      transcript: { orderBy: { startMs: "asc" } },
    },
  });
  if (!session) notFound();

  // Mark LIVE on first open or re-open.
  if (session.status === "DRAFT" || session.status === "ENDED") {
    await prisma.session.update({
      where: { id: session.id },
      data: { status: "LIVE", startedAt: session.status === "DRAFT" ? new Date() : session.startedAt },
    });
  }

  return (
    <HrInterviewRoom
      sessionId={session.id}
      jobTitle={session.jobTitle}
      durationMinutes={session.durationMinutes}
      candidateToken={session.candidateToken}
      userAvatarUrl={user.avatarUrl}
      userName={user.name}
      questions={session.questions.map((q) => ({
        id: q.id,
        text: q.text,
        order: q.order,
        status: q.status,
        note: q.note,
      }))}
      initialTranscript={session.transcript.map((t) => ({
        id: t.id,
        speakerRole: t.speakerRole,
        speakerName: t.speakerName,
        text: t.text,
        startMs: t.startMs,
        endMs: t.endMs,
      }))}
      policy={{
        maxCandidates: session.maxCandidates,
        requireAdmit: session.requireAdmit,
        allowedEmails: session.allowedEmails,
        screenShareRequirement: (session.screenShareRequirement as any) || "OPTIONAL",
        cameraRequirement: (session.cameraRequirement as any) || "MANDATORY",
        micRequirement: (session.micRequirement as any) || "MANDATORY",
        fullscreenRequirement: (session.fullscreenRequirement as any) || "MANDATORY",
      }}
    />
  );
}
