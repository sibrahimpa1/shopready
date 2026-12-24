import { LabelLoop } from "@/components/label-loop";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Label a switch loop" };

export default async function Page() {
  await requireRole("learner");
  return <LabelLoop />;
}
