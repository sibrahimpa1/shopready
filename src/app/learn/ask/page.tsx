import { Ask } from "@/components/ask";
import { requireRole } from "@/lib/session";
import { questionsOf } from "@/lib/store";

export const metadata = { title: "Ask" };

export default async function AskPage() {
  const me = await requireRole("learner");
  return <Ask history={questionsOf(me.id)} />;
}
