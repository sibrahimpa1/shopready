import { SkillBoard, type BoardLearner } from "@/components/skill-board";
import { SKILLS, type SkillId } from "@/content/skills";
import { PERMIT_TASKS, permitsOf, requirements } from "@/lib/permits";
import { requireRole } from "@/lib/session";
import { cohort } from "@/lib/sessions";
import { users } from "@/lib/store";

export const metadata = { title: "Board" };

export default async function Board() {
  const me = await requireRole("instructor");
  const group = cohort();
  const learners: BoardLearner[] = users()
    .filter((u) => u.role === "learner")
    .map((u) => ({
      id: u.id,
      name: u.name,
      skills: Object.fromEntries(
        SKILLS.map((s) => {
          const { state, dueAt, blockedBy, tries, trail } = group[u.id][s.id];
          return [s.id, { state, dueAt, blockedBy, tries, trail: trail.slice(-6).reverse().map(({ attempt: a }) => ({ id: a.id, at: a.at, correct: a.correct, detail: a.detail, by: a.by, assisted: a.assisted })) }];
        }),
      ) as BoardLearner["skills"],
      permits: permitsOf(u.id).map(({ id, task, name, state, why, issuedBy, expiresAt }) => ({ id, task, name, state, why, issuedBy, expiresAt })),
      requirements: Object.fromEntries(PERMIT_TASKS.map((t) => [t.id, requirements(u.id, t)])),
    }));
  return <SkillBoard learners={learners} skills={SKILLS.map(({ id, trade, name, short }: { id: SkillId; trade: string; name: string; short: string }) => ({ id, trade, name, short }))} tasks={PERMIT_TASKS} me={me.name} now={Date.now()} />;
}
