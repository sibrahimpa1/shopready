import type { Trade } from "./lessons";

export type SkillId =
  | "e-safe" | "e-lockout" | "e-dead" | "e-names" | "e-loop" | "e-fault"
  | "p-safe" | "p-parts" | "p-seal" | "p-drain" | "p-fault";

export interface Skill {
  id: SkillId;
  trade: Trade;
  name: string;
  short: string; // column heading on the instructor's board
  page: string; // where the lesson teaches it
  needs: SkillId[];
  handsOn: boolean; // ready only after a practice task or a pass in the shop
}

export const SKILLS: Skill[] = [
  { id: "e-safe", trade: "electrical", name: "Know what is supervised-only", short: "Supervised", page: "E1-1", needs: [], handsOn: false },
  { id: "e-lockout", trade: "electrical", name: "Lock out and tag", short: "Lockout", page: "E1-2", needs: ["e-safe"], handsOn: false },
  { id: "e-dead", trade: "electrical", name: "Test for dead", short: "Test dead", page: "E1-3", needs: ["e-lockout"], handsOn: false },
  { id: "e-names", trade: "electrical", name: "Name the conductors", short: "Conductors", page: "E2-2", needs: ["e-safe"], handsOn: false },
  { id: "e-loop", trade: "electrical", name: "Wire a switch loop", short: "Switch loop", page: "E2-3", needs: ["e-dead", "e-names"], handsOn: true },
  { id: "e-fault", trade: "electrical", name: "Find a wiring fault", short: "Wiring fault", page: "E3-2", needs: ["e-loop"], handsOn: true },
  { id: "p-safe", trade: "plumbing", name: "Gas and hot work rules", short: "Gas, torch", page: "P2-1", needs: [], handsOn: false },
  { id: "p-parts", trade: "plumbing", name: "Name the drain parts", short: "Drain parts", page: "P1-1", needs: ["p-safe"], handsOn: false },
  { id: "p-seal", trade: "plumbing", name: "Trap and vent", short: "Trap, vent", page: "P1-3", needs: ["p-parts"], handsOn: false },
  { id: "p-drain", trade: "plumbing", name: "Build a sink drain", short: "Sink drain", page: "P1-4", needs: ["p-seal"], handsOn: true },
  { id: "p-fault", trade: "plumbing", name: "Find a drain fault", short: "Drain fault", page: "P3-1", needs: ["p-drain"], handsOn: true },
];

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]));
export const skillById = (id: string) => BY_ID.get(id as SkillId);

/** Everything a skill opens up, directly or further along. */
export function leadsTo(id: SkillId): SkillId[] {
  const out = new Set<SkillId>();
  const walk = (s: SkillId) => {
    for (const next of SKILLS) if (next.needs.includes(s) && !out.has(next.id)) (out.add(next.id), walk(next.id));
  };
  walk(id);
  return [...out];
}
