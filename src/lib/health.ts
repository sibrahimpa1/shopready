/** The whole shop at a glance: how much is ready today, and which skill would move it most. */
import { SKILLS, type SkillId } from "@/content/skills";
import type { Estimate, Estimates, State } from "./mastery";

export interface Fix {
  skill: SkillId;
  learners: string[]; // open to them and not ready, the most urgent first
  due: number; // of those, had it and are losing it
  opens: number; // locked skills that wait for this one alone
  reach: number; // skills it moves: theirs and the ones it opens
}

export interface Health {
  ready: number;
  total: number;
  score: number; // percent
  counts: Record<State, number>;
  fixes: Fix[]; // biggest effect first
}

export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

const urgency = (e: Estimate) => (e.state === "due" ? 3 : e.lastMissed ? 2 : e.state === "learning" ? 1 : 0) - e.p / 10;

export function health(cohort: Record<string, Estimates>): Health {
  const counts: Health["counts"] = { ready: 0, due: 0, learning: 0, new: 0, locked: 0 };
  const everyone = Object.entries(cohort);
  for (const [, est] of everyone) for (const s of SKILLS) counts[est[s.id].state]++;
  const total = everyone.length * SKILLS.length;
  const fixes = SKILLS.map((s): Fix => {
    const need = everyone.filter(([, est]) => ["due", "learning", "new"].includes(est[s.id].state)).sort(([, a], [, b]) => urgency(b[s.id]) - urgency(a[s.id]));
    const opens = everyone.reduce((n, [, est]) => n + SKILLS.filter((x) => est[x.id].state === "locked" && est[x.id].blockedBy.length === 1 && est[x.id].blockedBy[0] === s.id).length, 0);
    return {
      skill: s.id,
      learners: need.map(([id]) => id),
      due: need.filter(([, est]) => est[s.id].state === "due").length,
      opens,
      reach: need.length + opens,
    };
  })
    .filter((f) => f.learners.length > 0)
    .sort((a, b) => b.reach - a.reach || b.due - a.due);
  return { ready: counts.ready, total, score: percent(counts.ready, total), counts, fixes };
}
