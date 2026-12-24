import { SinkDrain } from "@/components/sink-drain";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Build a sink drain" };

export default async function Page() {
  await requireRole("learner");
  return <SinkDrain />;
}
