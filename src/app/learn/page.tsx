import { Today } from "@/components/today";
import { requireRole } from "@/lib/session";
import { questionsOf } from "@/lib/store";

export const metadata = { title: "Today" };

export default async function LearnHome() {
  const me = await requireRole("learner");
  const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const replies = questionsOf(me.id)
    .filter((q) => q.status === "answered" && q.answeredAt! > since)
    .slice(-2)
    .reverse()
    .map((q) => ({ id: q.id, question: q.question, answer: q.answer!, by: q.answeredBy! }));
  return <Today replies={replies} />;
}
