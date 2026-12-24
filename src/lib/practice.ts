/**
 * Grading. The phone runs this for instant feedback without signal; the server runs
 * it again on the raw answers and keeps only its own result.
 */
import { z } from "zod";
import { ITEMS, itemById } from "@/content/items";
import { SKILLS, skillById, type SkillId } from "@/content/skills";
import { BOARD, checkBoard, PARTS, WIRE_LABELS } from "./activities";
import { gradeLoop, LOOP_FAULTS, LOOP_MODEL, POINT_IDS, type Point, type Step } from "./circuit";
import { judge } from "./diagnose";
import { DRAIN_FAULTS, DRAIN_MODEL, gradeDrain } from "./drain";
import type { Attempt, Estimates } from "./mastery";

const point = z.enum(POINT_IDS as [Point, ...Point[]]);
const ids = (xs: string[]) => z.enum(xs as [string, ...string[]]);
const faultWork = (faults: string[], tests: string[]) =>
  z.object({ fault: ids(faults), tests: z.array(ids(tests)).max(60), answer: ids(faults), hints: z.number().int().min(0).max(60) });

export const Work = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("item"), item: ids(ITEMS.map((i) => i.id)), choice: z.number().int().min(0).max(5) }),
  z.object({ kind: z.literal("label"), labels: z.record(z.string().max(4), z.enum(WIRE_LABELS).nullable()) }),
  z.object({
    kind: z.literal("loop"),
    steps: z.array(z.union([z.object({ do: z.enum(["join", "part"]), a: point, b: point }), z.object({ do: z.literal("tape"), at: z.enum(["W1", "W2"]) })])).min(1).max(300),
  }),
  z.object({ kind: z.literal("loop-fault"), ...faultWork(LOOP_FAULTS.map((f) => f.id), LOOP_MODEL.tests).shape }),
  z.object({ kind: z.literal("drain"), parts: z.array(ids(PARTS.map((p) => p.id))).max(12), slope: z.enum(["wall", "level", "trap"]), washer: z.enum(["fitting", "nut"]) }),
  z.object({ kind: z.literal("drain-fault"), ...faultWork(DRAIN_FAULTS.map((f) => f.id), DRAIN_MODEL.tests).shape }),
]);
export type Work = z.infer<typeof Work>;

export const TASK_SKILL: Record<Exclude<Work["kind"], "item">, SkillId> = {
  label: "e-names",
  loop: "e-loop",
  "loop-fault": "e-fault",
  drain: "p-drain",
  "drain-fault": "p-fault",
};

/** The page an attempt rests on. If that page changes, the attempt stops counting. */
export function pageFor(work: Work): string {
  if (work.kind === "item") return itemById(work.item)!.page;
  return work.kind === "label" ? "E2-3" : skillById(TASK_SKILL[work.kind])!.page;
}

export interface Grade {
  skill: SkillId;
  ref: string;
  correct: boolean;
  assisted: boolean;
  detail: string;
}

const times = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function grade(work: Work): Grade {
  switch (work.kind) {
    case "item": {
      const item = itemById(work.item)!;
      const correct = work.choice === item.answer;
      return { skill: item.skill, ref: item.id, correct, assisted: false, detail: correct ? item.ask : `${item.ask} Answered "${item.options[work.choice] ?? "?"}"` };
    }
    case "label": {
      const r = checkBoard(work.labels);
      return { skill: "e-names", ref: "board", correct: r.score === r.total, assisted: false, detail: `Labelled ${r.score} of ${BOARD.length} conductors` };
    }
    case "loop": {
      const r = gradeLoop(work.steps as Step[]);
      // A danger along the way counts as a miss even if it was undone before checking.
      const correct = r.pass && r.slips.length === 0;
      const detail = !r.pass ? r.findings[0].text : r.slips.length ? `Working loop, but on the way: ${r.slips[0].text}` : "Working loop, no slips";
      return { skill: "e-loop", ref: "loop", correct, assisted: false, detail };
    }
    case "drain": {
      const r = gradeDrain(work);
      return { skill: "p-drain", ref: "drain", correct: r.pass, assisted: false, detail: r.pass ? "Drains clear, seal holds" : r.issues[0].message };
    }
    default: {
      const m = work.kind === "loop-fault" ? LOOP_MODEL : DRAIN_MODEL;
      const d = judge(m, work.fault, work.tests, work.answer);
      const name = m.faults.find((f) => f.id === work.fault)!.name;
      const n = times(work.tests.length, "test");
      const detail = d.verdict === "proved" ? `${name}, proved in ${n}` : d.verdict === "unproved" ? `${name}, right but not proved (${d.left.length} still fitted)` : `Missed: ${name}`;
      return { skill: TASK_SKILL[work.kind], ref: work.fault, correct: d.verdict === "proved", assisted: work.hints > 0, detail };
    }
  }
}

// ---------------------------------------------------------------- what to do next
export interface Next {
  skill: SkillId;
  why: string;
}

/** Order: what is slipping, what was just missed, then the step that opens up the most. */
export function nextSkills(est: Estimates, session: SkillId[] = []): Next[] {
  const depth = (id: SkillId): number => Math.max(0, ...skillById(id)!.needs.map((n) => 1 + depth(n)));
  const rank = (id: SkillId): number => {
    const e = est[id];
    const base = e.state === "due" ? 300 - e.p * 100 : e.state === "learning" ? (e.lastMissed ? 180 : 140) + e.p * 20 : 100;
    return base + (session.includes(id) ? 60 : 0) - depth(id) * 4;
  };
  return SKILLS.filter((s) => ["due", "learning", "new"].includes(est[s.id].state))
    .sort((a, b) => rank(b.id) - rank(a.id))
    .map((s) => {
      const e = est[s.id];
      return { skill: s.id, why: e.state === "due" ? "Due again" : session.includes(s.id) ? "On your next session" : e.lastMissed ? "Missed last time" : e.state === "learning" ? "Keep going" : "Next step" };
    });
}

/** Up to `size` questions: the most urgent skills first, least recently seen question first, never two of a skill in a row. */
export function questionRound(est: Estimates, attempts: Attempt[], available: string[], size = 6, only?: SkillId): string[] {
  const seen = new Map<string, string>();
  for (const a of attempts) if (a.kind === "item" && (seen.get(a.ref) ?? "") < a.at) seen.set(a.ref, a.at);
  const order = only ? [only] : [...nextSkills(est).map((n) => n.skill), ...SKILLS.filter((s) => est[s.id].state === "ready").map((s) => s.id)];
  const piles = order
    .map((s) => ITEMS.filter((i) => i.skill === s && available.includes(i.id)).sort((a, b) => (seen.get(a.id) ?? "").localeCompare(seen.get(b.id) ?? "") || a.id.localeCompare(b.id)))
    .filter((p) => p.length);
  const out: string[] = [];
  for (let k = 0; out.length < size && piles.some((p) => p.length > k); k++)
    for (const p of piles.slice(0, 3)) if (p[k] && out.length < size) out.push(p[k].id);
  for (const p of piles.slice(3)) if (out.length < size) out.push(p[0].id);
  return out;
}

/** A fault this person hasn't proved lately. */
export function pickFault(kind: "loop-fault" | "drain-fault", attempts: Attempt[], not?: string): string {
  const faults = (kind === "loop-fault" ? LOOP_FAULTS : DRAIN_FAULTS).map((f) => f.id);
  const last = new Map<string, string>();
  for (const a of attempts) if (a.kind === kind && a.correct && (last.get(a.ref) ?? "") < a.at) last.set(a.ref, a.at);
  // Shuffle by hash so the list order doesn't give the fault away.
  const h = (s: string) => [...`${s}${attempts.length}`].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
  return faults.filter((f) => f !== not).sort((a, b) => (last.get(a) ?? "").localeCompare(last.get(b) ?? "") || h(a) - h(b))[0];
}
