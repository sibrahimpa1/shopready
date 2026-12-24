/** Ask the tutor as a signed-in learner and keep the result. */
import type { User } from "@/content/roster";
import { aiEnabled, aiTutorAnswer } from "./ai";
import { approvedPages, questionByClientId, saveQuestion, type Question } from "./store";
import { askTutor } from "./tutor";

export async function ask(learner: User, clientId: string, question: string): Promise<Question> {
  const before = questionByClientId(learner.id, clientId);
  if (before) return before;
  const outcome = await askTutor(question, { pages: approvedPages(), ai: aiEnabled() ? aiTutorAnswer : undefined });
  const near =
    outcome.kind === "answer" ? [] : outcome.kind === "escalate" ? outcome.nearMiss.map((c) => c.pageId) : outcome.citation ? [outcome.citation.pageId] : [];
  return saveQuestion({ clientId, learnerId: learner.id, question, outcome, near });
}
