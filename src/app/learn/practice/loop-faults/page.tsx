import { LoopFaults } from "@/components/loop-faults";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Find the wiring fault" };

export default async function Page() {
  await requireRole("learner");
  return <LoopFaults />;
}
