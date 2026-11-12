import { LearnerShell } from "@/components/learner-shell";
import { SinkDrainActivity } from "@/components/sink-drain";

export default function SinkDrainPage() {
  return (
    <LearnerShell title="Practice · Build a sink drain" tab="practice" back="/learn">
      <SinkDrainActivity />
    </LearnerShell>
  );
}
