import { LearnerShell } from "@/components/learner-shell";
import { SwitchLoopActivity } from "@/components/switch-loop";

export default function SwitchLoopPage() {
  return (
    <LearnerShell title="Practice · Label the switch loop" tab="practice" back="/learn">
      <SwitchLoopActivity />
    </LearnerShell>
  );
}
