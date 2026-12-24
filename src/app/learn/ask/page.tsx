import { LearnerShell } from "@/components/learner-shell";
import { TutorChat } from "@/components/tutor-chat";
import { questionsOf } from "@/lib/store";
import { requireRole } from "@/lib/session";

export default async function AskPage() {
  const user = await requireRole("learner");
  return (
    <LearnerShell title="Ask the tutor" tab="ask" back="/learn">
      <TutorChat history={questionsOf(user.id)} />
    </LearnerShell>
  );
}
