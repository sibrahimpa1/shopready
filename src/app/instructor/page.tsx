import { Overview, type Need, type Upcoming } from "@/components/overview";
import type { BoardLearner } from "@/components/skill-board";
import { SKILLS } from "@/content/skills";
import { health } from "@/lib/health";
import { memory } from "@/lib/mastery";
import { PERMIT_TASKS, permitsOf, requirements } from "@/lib/permits";
import { checkPlan, FIRST_SETUP, planSession } from "@/lib/planner";
import { requireRole } from "@/lib/session";
import { cohort, nextSession, nextWeekday, readyOver } from "@/lib/sessions";
import { allPages, draftedPages, inbox, pageById, users } from "@/lib/store";

export const metadata = { title: "Overview" };

export default async function Board() {
  const me = await requireRole("instructor");
  const now = Date.now();
  const group = cohort();
  const people = users().filter((u) => u.role === "learner");
  const learners: BoardLearner[] = people.map((u) => ({
    id: u.id,
    name: u.name,
    skills: Object.fromEntries(
      SKILLS.map((s) => {
        const e = group[u.id][s.id];
        return [
          s.id,
          {
            state: e.state,
            dueAt: e.dueAt,
            blockedBy: e.blockedBy,
            line: memory(e, now).map(({ t, p }) => ({ t, p: Math.round(p * 1000) / 1000 })),
            trail: e.trail.slice(-6).reverse().map(({ attempt: a }) => ({ id: a.id, at: a.at, correct: a.correct, detail: a.detail, by: a.by, assisted: a.assisted, steps: a.kind !== "item" && a.kind !== "shop" })),
          },
        ];
      }),
    ) as BoardLearner["skills"],
    permits: permitsOf(u.id).map(({ id, task, name, state, why, issuedBy, expiresAt }) => ({ id, task, name, state, why, issuedBy, expiresAt })),
    requirements: Object.fromEntries(PERMIT_TASKS.map((t) => [t.id, requirements(u.id, t)])),
  }));

  const published = nextSession();
  const plan = published?.plan ?? planSession(group, FIRST_SETUP);
  const { ready } = checkPlan(plan, group, published?.setup ?? FIRST_SETUP, (id) => id);
  const upcoming: Upcoming = { published: !!published, heldOn: published?.heldOn ?? nextWeekday(), blocks: plan.blocks.map((b) => b.map((s) => ({ skill: s.skill, seats: s.seats.length }))), ready };

  const needs: Need[] = [
    ...inbox()
      .filter((q) => q.status === "open")
      .map((q): Need => ({ id: q.id, kind: q.kind === "supervised" ? "supervised" : "question", title: q.question, note: q.learner, href: "/instructor/questions" })),
    ...draftedPages().map((id): Need => ({ id: `draft-${id}`, kind: "draft", title: pageById(id)!.title, note: `Draft of page ${id}`, href: "/instructor/materials" })),
    ...allPages()
      .filter((p) => p.status === "pending")
      .map((p): Need => ({ id: p.id, kind: "page", title: p.title, note: `New page ${p.id}`, href: "/instructor/materials" })),
  ];

  return (
    <Overview
      learners={learners}
      skills={SKILLS.map(({ id, trade, name, short }) => ({ id, trade, name, short }))}
      tasks={PERMIT_TASKS}
      me={me.name}
      now={now}
      health={health(group)}
      history={readyOver(14, now)}
      upcoming={upcoming}
      needs={needs}
    />
  );
}
