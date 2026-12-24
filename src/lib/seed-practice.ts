/**
 * Three weeks of made-up practice for the demo cohort. Each learner has an ability and
 * a habit, follows the app's own suggestions, and every answer goes through the real grader.
 */
import { randomUUID } from "node:crypto";
import { ITEMS, itemById } from "@/content/items";
import { roster } from "@/content/roster";
import { skillById, type SkillId } from "@/content/skills";
import { BOARD } from "./activities";
import { LOOP_MODEL, SOLUTION, type Step } from "./circuit";
import { run } from "./db";
import { bestTest, stillFits, type FaultModel } from "./diagnose";
import { DRAIN_MODEL } from "./drain";
import { estimateAll, type Attempt } from "./mastery";
import { grade, nextSkills, pageFor, pickFault, questionRound, type Work } from "./practice";

const DAY = 86_400_000;
const PEOPLE: Record<string, { skill: number; habit: number; from: number; until: number }> = {
  amara: { skill: 0.95, habit: 0.9, from: 22, until: 0.4 },
  ben: { skill: 0.74, habit: 0.6, from: 20, until: 0.6 },
  chloe: { skill: 0.88, habit: 0.65, from: 19, until: 1.2 },
  dev: { skill: 0.66, habit: 0.75, from: 17, until: 0.5 },
  elena: { skill: 0.94, habit: 0.8, from: 24, until: 5 },
  finn: { skill: 0.62, habit: 0.5, from: 14, until: 2 },
  grace: { skill: 0.86, habit: 0.85, from: 18, until: 0.3 },
  hassan: { skill: 0.82, habit: 0.6, from: 21, until: 0.7 },
  isla: { skill: 0.92, habit: 0.95, from: 11, until: 0.3 },
  jonah: { skill: 0.7, habit: 0.45, from: 18, until: 7 },
  kim: { skill: 0.84, habit: 0.8, from: 11, until: 0.8 },
  luca: { skill: 0.75, habit: 0.6, from: 6, until: 1 },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function solve(m: FaultModel, fault: string, right: boolean): { tests: string[]; answer: string } {
  const tests: string[] = [];
  let left = stillFits(m, m.symptom(fault), []);
  for (let t = bestTest(m, left); t && (right || tests.length < 1); t = bestTest(m, left)) {
    tests.push(t);
    left = left.filter((c) => m.read(c, t!) === m.read(fault, t!));
  }
  if (right) return { tests: tests.length ? tests : [m.tests[0]], answer: fault };
  return { tests, answer: left.find((f) => f !== fault) ?? m.faults.find((f) => f.id !== fault)!.id };
}

function workFor(skill: SkillId, history: Attempt[], right: boolean): Work {
  const hands = history.some((a) => a.skill === skill && a.kind !== "item" && a.correct);
  const asked = history.some((a) => a.skill === skill && a.kind === "item" && a.correct);
  if (skill === "e-loop" && (!hands || asked)) {
    const joints: Step[] = SOLUTION.map(([a, b]) => ({ do: "join", a, b }));
    const tape: Step[] = [{ do: "tape", at: "W1" }, { do: "tape", at: "W2" }];
    if (right) return { kind: "loop", steps: [...joints, ...tape] };
    const short: Step[] = [{ do: "join", a: "SB", b: "SW" }, { do: "part", a: "SB", b: "SW" }];
    const neutral: Step[] = ([["SB", "LB"], ["SW", "W1"], ["B1", "LS"]] as const).map(([a, b]) => ({ do: "join", a, b }));
    const wrong: Step[][] = [
      [...joints, tape[0]], // forgot the tape in the switch box
      [joints[3], ...short, ...joints.filter((_, i) => i !== 3), ...tape], // crossed line and neutral, then put it right
      [...neutral, ...joints.slice(3)], // put the switch on the neutral
      [...joints.slice(0, 6), ...tape], // left the green screw off
    ];
    return { kind: "loop", steps: wrong[history.length % wrong.length] };
  }
  if (skill === "p-drain" && (!hands || asked)) return { kind: "drain", parts: ["tailpiece", "p-trap", "trap-arm", "san-tee"], slope: "wall", washer: right ? "fitting" : "nut" };
  if (skill === "e-fault" || skill === "p-fault") {
    const kind = skill === "e-fault" ? "loop-fault" : "drain-fault";
    const fault = pickFault(kind, history);
    return { kind, fault, ...solve(kind === "loop-fault" ? LOOP_MODEL : DRAIN_MODEL, fault, right), hints: 0 };
  }
  if (skill === "e-names" && asked && !hands) return { kind: "label", labels: Object.fromEntries(BOARD.map((w) => [w.id, !right && w.id === "L3" ? "neutral" : w.key])) };
  const item = itemById(questionRound(estimateAll(history, 0), history, ITEMS.map((i) => i.id), 1, skill)[0])!;
  return { kind: "item", item: item.id, choice: right ? item.answer : (item.answer + 1) % item.options.length };
}

export function seedPractice(now: number): void {
  roster.forEach((u, n) => {
    const who = PEOPLE[u.id];
    if (!who) return;
    const roll = rng(977 * (n + 3));
    const history: Attempt[] = [];
    for (let day = who.from; day > who.until; day--) {
      if (roll() > who.habit) continue;
      for (let k = 0; k < 3; k++) {
        const at = now - day * DAY + k * 4 * 60_000 + Math.floor(roll() * 3_600_000 * 3);
        if (at > now) break;
        const est = estimateAll(history, at);
        const options = nextSkills(est);
        if (!options.length) break;
        const skill = options[Math.floor(roll() * Math.min(2, options.length))].skill;
        const chance = who.skill - (skillById(skill)!.handsOn ? 0.12 : 0) + Math.min(0.12, est[skill].tries * 0.04);
        const work = workFor(skill, history, roll() < chance);
        const g = grade(work);
        const a: Attempt = { ...g, id: randomUUID(), kind: work.kind, at: new Date(at).toISOString(), counts: true };
        history.push(a);
        run(
          "INSERT INTO attempts VALUES (?,?,?,?,?,?,?,1,?,?,?,?,?,'counted',NULL)",
          a.id, u.id, g.skill, work.kind, g.ref, JSON.stringify(work), pageFor(work), a.at, a.at, g.correct ? 1 : 0, g.assisted ? 1 : 0, g.detail,
        );
      }
    }
  });
  // What the instructors have seen in the shop this week.
  const seen: [string, SkillId, string, number][] = [
    ["kim", "e-loop", "Wired it alone, taped the white at both ends", 0.9],
    ["isla", "e-loop", "Clean loop, tugged every marrette", 2.1],
    ["isla", "p-parts", "Laid the whole drain out in order", 2.1],
    ["hassan", "e-loop", "Good loop, bond joined in both boxes", 3.2],
  ];
  for (const [learner, skill, what, days] of seen) {
    const at = new Date(now - days * DAY).toISOString();
    run("INSERT INTO attempts VALUES (?,?,?,'shop','shop',?,?,1,?,?,1,0,?,'counted','R. Okafor')", randomUUID(), learner, skill, JSON.stringify({ seen: what }), skillById(skill)!.page, at, at, what);
  }
}
