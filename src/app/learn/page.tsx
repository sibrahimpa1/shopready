import { Today } from "@/components/today";
import { permitsOf } from "@/lib/permits";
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
  const corrected = questionsOf(me.id)
    .filter((q) => q.status === "done" && q.correction && q.correction.at > since)
    .slice(-2)
    .map((q) => ({ id: q.id, question: q.question, answer: q.correction!.outcome.kind === "answer" ? q.correction!.outcome.answer : "", by: `Corrected, page ${q.correction!.page} changed` }));
  const permits = permitsOf(me.id).filter((p) => p.state === "active").map(({ id, name, issuedBy, expiresAt }) => ({ id, name, issuedBy, expiresAt }));
  return <Today replies={[...corrected, ...replies]} permits={permits} />;
}
