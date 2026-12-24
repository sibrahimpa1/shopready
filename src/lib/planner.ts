/**
 * Plans the next shop session: which stations to run in each block and who goes where.
 * Within a block it tries every set of stations the shop can staff and house, and seats
 * people optimally for each. Later blocks are planned on what the earlier ones should teach.
 */
import { leadsTo, SKILLS, skillById, type SkillId } from "@/content/skills";
import { READY, type Estimates } from "./mastery";

export interface Station {
  skill: SkillId;
  name: string;
  seats: number;
  staffed: boolean; // needs an instructor the whole time
  uses?: "boards" | "sinks";
}

export const STATIONS: Station[] = [
  { skill: "e-safe", name: "Electrical rules, at the table", seats: 6, staffed: true },
  { skill: "e-lockout", name: "Lockout drill", seats: 4, staffed: true },
  { skill: "e-dead", name: "Live-dead-live with the proving unit", seats: 4, staffed: true },
  { skill: "e-names", name: "Conductor sorting", seats: 6, staffed: false },
  { skill: "e-loop", name: "Wire the loop", seats: 4, staffed: false, uses: "boards" },
  { skill: "e-fault", name: "Faulty boards", seats: 3, staffed: false, uses: "boards" },
  { skill: "p-safe", name: "Gas and hot work rules, at the table", seats: 6, staffed: true },
  { skill: "p-parts", name: "Drain parts tray", seats: 6, staffed: false },
  { skill: "p-seal", name: "Clear trap demo", seats: 6, staffed: true },
  { skill: "p-drain", name: "Build the drain", seats: 3, staffed: false, uses: "sinks" },
  { skill: "p-fault", name: "Leaking sinks", seats: 3, staffed: false, uses: "sinks" },
];
export const stationFor = (skill: SkillId) => STATIONS.find((s) => s.skill === skill)!;
const MAX_STATIONS = 4;

export interface Setup {
  blocks: number;
  instructors: number;
  absent: string[];
}
/** Where planning starts before anyone changes it. */
export const FIRST_SETUP: Setup = { blocks: 3, instructors: 1, absent: [] };
export interface Seat {
  learner: string;
  why: string;
}
export type Block = { skill: SkillId; seats: Seat[] }[];
export interface Plan {
  blocks: Block[];
}

/** What planning needs to know about someone: how sure we are of each skill, and which ones they have had. */
interface Person {
  id: string;
  p: Record<string, number>;
  had: Set<SkillId>;
  why: Record<string, string>;
}

const TAUGHT = 0.6; // share of the remaining gap one staffed or hands-on block closes

function people(cohort: Record<string, Estimates>, absent: string[]): Person[] {
  return Object.entries(cohort)
    .filter(([id]) => !absent.includes(id))
    .map(([id, est]) => ({
      id,
      p: Object.fromEntries(SKILLS.map((s) => [s.id, est[s.id].state === "ready" ? 1 : Math.min(est[s.id].p, READY - 0.01)])),
      // Same rule as the learner app: once had, a skill stays open for what follows, even after a miss.
      had: new Set(SKILLS.filter((s) => !SKILLS.some((next) => est[next.id].blockedBy.includes(s.id))).map((s) => s.id)),
      why: Object.fromEntries(
        SKILLS.map((s) => {
          const e = est[s.id];
          return [s.id, e.state === "due" ? "Due again" : e.lastMissed ? "Missed last time" : e.state === "learning" ? "Partway" : "New"];
        }),
      ),
    }));
}

export const openTo = (who: Pick<Person, "had">, skill: SkillId) => skillById(skill)!.needs.every((n) => who.had.has(n));

function gain(who: Person, skill: SkillId): number {
  const p = who.p[skill];
  if (p >= READY || !openTo(who, skill)) return 0;
  const after = p + (1 - p) * TAUGHT;
  // Worth more when it opens further skills, and when it finishes something rather than starting it.
  return (after - p) * (1 + 0.15 * leadsTo(skill).length) + (after >= READY ? 0.3 : 0);
}

function teach(who: Person, skill: SkillId): void {
  who.p[skill] += (1 - who.p[skill]) * TAUGHT;
  if (who.p[skill] >= READY) who.had.add(skill);
  who.why[skill] = "Second go";
}

/** Highest total value with one seat each (Hungarian method on costs). Returns a column per row, or -1. */
export function assign(value: number[][]): number[] {
  const n = value.length;
  if (n === 0) return [];
  const real = value[0].length;
  const m = real + n; // a spare column each: staying unassigned is always possible
  const cost = (i: number, j: number) => (j < real && value[i][j] > 0 ? -value[i][j] : 0);
  const u = new Float64Array(n + 1);
  const v = new Float64Array(m + 1);
  const row = new Int32Array(m + 1);
  const way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    row[0] = i;
    let j0 = 0;
    const min = new Float64Array(m + 1).fill(Infinity);
    const used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = row[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const c = cost(i0 - 1, j - 1) - u[i0] - v[j];
        if (c < min[j]) (min[j] = c), (way[j] = j0);
        if (min[j] < delta) (delta = min[j]), (j1 = j);
      }
      for (let j = 0; j <= m; j++)
        if (used[j]) (u[row[j]] += delta), (v[j] -= delta);
        else min[j] -= delta;
      j0 = j1;
    } while (row[j0] !== 0);
    do {
      const j1 = way[j0];
      row[j0] = row[j1];
      j0 = j1;
    } while (j0);
  }
  const out = new Array<number>(n).fill(-1);
  for (let j = 1; j <= real; j++) if (row[j] && value[row[j] - 1][j - 1] > 0) out[row[j] - 1] = j - 1;
  return out;
}

/** Why a set of stations can't run together, or null when it can. */
export function shopLimit(skills: SkillId[], instructors: number): string | null {
  const stations = skills.map(stationFor);
  if (new Set(skills).size < skills.length) return "The same station is there twice.";
  if (skills.length > MAX_STATIONS) return `The shop has room for ${MAX_STATIONS} stations.`;
  const staffed = stations.filter((s) => s.staffed).length;
  if (staffed > instructors) return `${staffed} stations need an instructor, and ${instructors === 1 ? "only one is" : `${instructors} are`} there.`;
  return null;
}

function subsets(instructors: number, wanted: SkillId[]): SkillId[][] {
  let out: SkillId[][] = [[]];
  for (const s of wanted) out = out.concat(out.filter((x) => x.length < MAX_STATIONS).map((x) => [...x, s]));
  return out.filter((x) => x.length > 0 && !shopLimit(x, instructors));
}

export function planSession(cohort: Record<string, Estimates>, setup: Setup): Plan {
  const crew = people(cohort, setup.absent);
  const blocks: Block[] = [];
  for (let b = 0; b < setup.blocks; b++) {
    const wanted = STATIONS.map((s) => s.skill).filter((s) => crew.some((w) => gain(w, s) > 0));
    let best: { score: number; block: Block } = { score: 0, block: [] };
    for (const set of subsets(setup.instructors, wanted)) {
      const seats = set.flatMap((s) => Array.from({ length: stationFor(s).seats }, () => s));
      const got = assign(crew.map((w) => seats.map((s) => gain(w, s))));
      const block = set.map((skill) => ({ skill, seats: crew.flatMap((w, i) => (got[i] >= 0 && seats[got[i]] === skill ? [{ learner: w.id, why: w.why[skill] }] : [])) }));
      if (block.some((s) => s.seats.length === 0)) continue;
      // Setting a station up has a price, so one person alone rarely gets their own.
      const score = crew.reduce((n, w, i) => n + (got[i] >= 0 ? gain(w, seats[got[i]]) : 0), 0) - 0.35 * set.length;
      if (score > best.score + 1e-9) best = { score, block };
    }
    blocks.push(best.block);
    for (const s of best.block) for (const seat of s.seats) teach(crew.find((w) => w.id === seat.learner)!, s.skill);
  }
  return { blocks };
}

export interface PlanCheck {
  problems: string[]; // can't be published like this
  idle: { learner: string; block: number; why: string }[];
  ready: { before: number; after: number }; // skills at "ready" across everyone present
}

/** The same limits for a plan someone has edited. The server runs this again before publishing. */
export function checkPlan(plan: Plan, cohort: Record<string, Estimates>, setup: Setup, nameOf: (id: string) => string): PlanCheck {
  const crew = people(cohort, setup.absent);
  const count = () => crew.reduce((n, w) => n + SKILLS.filter((s) => w.p[s.id] >= READY).length, 0);
  const before = count();
  const problems: string[] = [];
  const idle: PlanCheck["idle"] = [];
  if (plan.blocks.length !== setup.blocks) problems.push("The number of blocks doesn't match.");
  plan.blocks.forEach((block, b) => {
    const limit = shopLimit(block.map((s) => s.skill), setup.instructors);
    if (limit) problems.push(`Block ${b + 1}: ${limit}`);
    const seen = new Set<string>();
    for (const s of block) {
      const st = stationFor(s.skill);
      if (s.seats.length > st.seats) problems.push(`Block ${b + 1}: ${st.name} has ${st.seats} places.`);
      for (const { learner } of s.seats) {
        const who = crew.find((w) => w.id === learner);
        if (!who) problems.push(`Block ${b + 1}: ${nameOf(learner)} isn't there.`);
        else if (seen.has(learner)) problems.push(`Block ${b + 1}: ${nameOf(learner)} is in two places.`);
        else if (!openTo(who, s.skill)) {
          const needs = skillById(s.skill)!.needs.filter((n) => !who.had.has(n));
          problems.push(`Block ${b + 1}: ${nameOf(learner)} needs ${needs.map((n) => skillById(n)!.name.toLowerCase()).join(" and ")} before ${st.name.toLowerCase()}.`);
        }
        seen.add(learner);
      }
    }
    for (const w of crew) if (!seen.has(w.id)) idle.push({ learner: w.id, block: b, why: SKILLS.some((s) => gain(w, s.id) > 0) ? "No place left" : "Nothing due" });
    for (const s of block) for (const { learner } of s.seats) {
      const who = crew.find((w) => w.id === learner);
      if (who && who.p[s.skill] < READY) teach(who, s.skill);
    }
  });
  return { problems, idle, ready: { before, after: count() } };
}
