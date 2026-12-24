import { LearnerShell } from "@/components/learner-shell";
import { SinkDrainActivity } from "@/components/sink-drain";
import { requireRole } from "@/lib/session";

export default async function SinkDrainPage() {
  await requireRole("learner");
  return (
    <LearnerShell title="Practice · Build a sink drain" tab="practice" back="/learn">
      <SinkDrainActivity />
    </LearnerShell>
  );
}
