import { LearnerShell } from "@/components/learner-shell";
import { TutorChat } from "@/components/tutor-chat";

export default function AskPage() {
  return (
    <LearnerShell title="Ask the tutor" tab="ask" back="/learn">
      <TutorChat />
    </LearnerShell>
  );
}
