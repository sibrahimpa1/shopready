import { DrainFaults } from "@/components/drain-faults";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Find the drain fault" };

export default async function Page() {
  await requireRole("learner");
  return <DrainFaults />;
}
