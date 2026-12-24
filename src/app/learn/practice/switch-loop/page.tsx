import { LearnerShell } from "@/components/learner-shell";
import { SwitchLoopActivity } from "@/components/switch-loop";
import { requireRole } from "@/lib/session";

export default async function SwitchLoopPage() {
  await requireRole("learner");
  return (
    <LearnerShell title="Practice · Label the switch loop" tab="practice" back="/learn">
      <SwitchLoopActivity />
    </LearnerShell>
  );
}
