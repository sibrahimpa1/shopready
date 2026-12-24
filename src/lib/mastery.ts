/**
 * How sure are we that someone has a skill, today? Bayesian knowledge tracing over
 * their attempts, with forgetting: each later success makes the memory last longer,
 * a miss shortens it. The estimate is replayed from the attempts every time, so work
 * that arrives late from an offline phone lands in its right place.
 */
import { SKILLS, skillById, type SkillId } from "@/content/skills";

export type AttemptKind = "item" | "label" | "loop" | "loop-fault" | "drain" | "drain-fault" | "shop";

export interface Attempt {
  id: string;
  skill: SkillId;
  kind: AttemptKind;
  ref: string; // which question, build or fault
  at: string;
  correct: boolean;
  assisted: boolean; // used a hint
  counts: boolean; // false when its page changed since, or it was taken back
  detail: string;
  by?: string; // instructor, for a check in the shop
}

const DAY = 86_400_000;
export const READY = 0.8;
const START = 0.15;
const FIRST_HALF_LIFE = 9; // days
const MAX_HALF_LIFE = 120;

// guess: right without knowing it. slip: wrong while knowing it. learn: picked it up by doing it.
const MODEL: Record<AttemptKind, { guess: number; slip: number; learn: number }> = {
  item: { guess: 0.28, slip: 0.1, learn: 0.12 },
  label: { guess: 0.08, slip: 0.12, learn: 0.2 },
  loop: { guess: 0.04, slip: 0.12, learn: 0.25 },
  "loop-fault": { guess: 0.1, slip: 0.15, learn: 0.25 },
  drain: { guess: 0.04, slip: 0.12, learn: 0.25 },
  "drain-fault": { guess: 0.14, slip: 0.15, learn: 0.25 },
  shop: { guess: 0.02, slip: 0.05, learn: 0.3 },
};
const HANDS_ON = new Set<AttemptKind>(["loop", "loop-fault", "drain", "drain-fault", "shop"]);

export type State = "locked" | "new" | "learning" | "ready" | "due";

export interface Estimate {
  skill: SkillId;
  p: number; // now
  state: State;
  dueAt?: string; // when a ready skill drops below the line
  blockedBy: SkillId[];
  tries: number;
  lastMissed: boolean;
  trail: { attempt: Attempt; before: number; after: number }[];
}

const fade = (p: number, days: number, halfLife: number) => (p <= START ? p : START + (p - START) * 0.5 ** (Math.max(0, days) / halfLife));

export function estimateSkill(skill: SkillId, attempts: Attempt[], now: number): Omit<Estimate, "state" | "blockedBy"> & { reached: boolean } {
  const mine = attempts
    .filter((a) => a.skill === skill && a.counts)
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  let p = START;
  let halfLife = FIRST_HALF_LIFE;
  let last = 0;
  let reached = false;
  const right = new Set<string>();
  const trail: Estimate["trail"] = [];
  const enough = () => right.size >= 2 && (!skillById(skill)!.handsOn || mine.some((a) => a.correct && HANDS_ON.has(a.kind) && right.has(`${a.kind}:${a.ref}`)));
  for (const a of mine) {
    const t = Date.parse(a.at);
    const before = last ? fade(p, (t - last) / DAY, halfLife) : p;
    const m = MODEL[a.kind];
    const guess = a.assisted ? Math.max(0.45, m.guess) : m.guess;
    const known = a.correct ? (before * (1 - m.slip)) / (before * (1 - m.slip) + (1 - before) * guess) : (before * m.slip) / (before * m.slip + (1 - before) * (1 - guess));
    p = known + (1 - known) * m.learn;
    // Recalling it after a gap is what makes it stick; answering twice in a row isn't.
    if (!a.correct) halfLife = Math.max(3, halfLife / 2);
    else if (last && t - last > DAY / 2) halfLife = Math.min(MAX_HALF_LIFE, halfLife * 1.9);
    if (a.correct) right.add(`${a.kind}:${a.ref}`);
    last = t;
    trail.push({ attempt: a, before, after: p });
    if (p >= READY && enough()) reached = true;
  }
  const current = last ? fade(p, (now - last) / DAY, halfLife) : p;
  const solid = p >= READY && enough();
  return {
    skill,
    p: current,
    reached: reached && enough(),
    dueAt: solid ? new Date(last + halfLife * Math.log2((p - START) / (READY - START)) * DAY).toISOString() : undefined,
    tries: mine.length,
    lastMissed: mine.length > 0 && !mine[mine.length - 1].correct,
    trail,
  };
}

export type Estimates = Record<SkillId, Estimate>;

export function estimateAll(attempts: Attempt[], now: number): Estimates {
  const raw = new Map(SKILLS.map((s) => [s.id, estimateSkill(s.id, attempts, now)]));
  return Object.fromEntries(
    SKILLS.map((s) => {
      const { reached, ...e } = raw.get(s.id)!;
      // Having had a prerequisite is enough to practise. Permits ask for "ready now".
      const blockedBy = s.needs.filter((n) => !raw.get(n)!.reached);
      const ready = !!e.dueAt && e.p >= READY;
      const state: State = ready ? "ready" : reached && !e.lastMissed ? "due" : blockedBy.length && !e.tries ? "locked" : e.tries ? "learning" : "new";
      return [s.id, { ...e, state, blockedBy }];
    }),
  ) as Estimates;
}

/** The estimate over time, for drawing: up or down with each attempt, fading in between. */
export function memory(e: Pick<Estimate, "trail" | "p">, now: number): { t: number; p: number }[] {
  if (!e.trail.length) return [];
  return [...e.trail.flatMap(({ attempt, before, after }) => [{ t: Date.parse(attempt.at), p: before }, { t: Date.parse(attempt.at), p: after }]), { t: now, p: e.p }];
}
