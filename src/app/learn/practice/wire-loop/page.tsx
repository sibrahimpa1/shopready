import { WireLoop } from "@/components/wire-loop";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Wire a switch loop" };

export default async function Page() {
  await requireRole("learner");
  return <WireLoop />;
}
