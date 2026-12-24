import { PracticeList } from "@/components/practice-list";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Practice" };

export default async function Practice() {
  await requireRole("learner");
  return <PracticeList />;
}
