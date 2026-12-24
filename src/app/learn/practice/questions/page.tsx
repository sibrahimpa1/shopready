import { Questions } from "@/components/questions";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Questions" };

export default async function Page() {
  await requireRole("learner");
  return <Questions />;
}
