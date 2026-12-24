/** The sink drain: what a finished assembly does when the sink empties, and faults to find in one. */
import { checkDrain, PARTS, type DrainIssue } from "./activities";
import type { Fault, FaultModel } from "./diagnose";

export interface DrainBuild {
  parts: string[];
  slope: "wall" | "level" | "trap"; // which way the trap arm falls
  washer: "fitting" | "nut"; // where the tapered side points
}

export interface DrainRun {
  seal: "full" | "siphoned" | "none";
  flow: "clear" | "slow" | "blocked";
  leaks: boolean;
  gas: boolean;
}

export function runWater({ parts, slope, washer }: DrainBuild): DrainRun {
  const has = (id: string) => parts.includes(id);
  const trapped = has("p-trap") || has("s-trap");
  const atWall = PARTS.some((p) => p.role === "wall" && has(p.id));
  const siphons = has("s-trap") || !has("san-tee");
  const seal = !trapped ? "none" : siphons ? "siphoned" : "full";
  const flow = !atWall && !has("s-trap") ? "blocked" : has("flex") || (has("trap-arm") && slope !== "wall") ? "slow" : "clear";
  return { seal, flow, leaks: washer === "nut", gas: seal !== "full" };
}

export function gradeDrain(b: DrainBuild): { pass: boolean; issues: DrainIssue[]; run: DrainRun } {
  const issues = [...checkDrain(b.parts).issues];
  if (b.parts.includes("trap-arm") && b.slope !== "wall")
    issues.push({ severity: "fix", message: b.slope === "trap" ? "The trap arm falls back toward the trap. Slope it down to the wall." : "The trap arm is level. Slope it down to the wall.", cite: "P1-3" });
  if (b.washer === "nut") issues.push({ severity: "fix", message: "The washers are backwards. The tapered side faces the fitting.", cite: "P1-1" });
  return { pass: issues.length === 0, issues, run: runWater(b) };
}

export const DRAIN_CHECKS = {
  seal: "Look at the water left in the trap",
  listen: "Fill the sink, pull the stopper, listen",
  "joint-top": "Dry towel on the tailpiece joint",
  "joint-arm": "Dry towel on the trap arm joint",
  level: "Level on the trap arm",
  wall: "Look at the fitting at the wall",
} as const;
export type DrainCheck = keyof typeof DRAIN_CHECKS;

const FINE: Record<DrainCheck, string> = {
  seal: "Full",
  listen: "Fast and quiet",
  "joint-top": "Dry",
  "joint-arm": "Dry",
  level: "Falls to the wall",
  wall: "Sanitary tee",
};

interface DrainFault extends Fault {
  symptom: string;
  shows: Partial<Record<DrainCheck, string>>;
}
const SMELL = "Sewer smell the day after use";
const SLOW = "Sink empties slowly";
const WET = "Water in the cabinet";

export const DRAIN_FAULTS: DrainFault[] = [
  { id: "no-vent", name: "Plain elbow at the wall, no vent", fix: "Swap the elbow for a vented sanitary tee.", cite: "P1-3", symptom: SMELL, shows: { seal: "Low", listen: "Gurgles", wall: "Plain elbow" } },
  { id: "vent-blocked", name: "Blocked vent", fix: "Have the vent cleared above the tee.", cite: "P3-1", symptom: SMELL, shows: { seal: "Low", listen: "Gurgles" } },
  { id: "s-trap", name: "S-trap into the floor", fix: "Replace it with a P-trap and a trap arm.", cite: "P1-3", symptom: SMELL, shows: { seal: "Low", listen: "Gurgles", wall: "No pipe to the wall", level: "No trap arm" } },
  { id: "backfall", name: "Trap arm falls back to the trap", fix: "Reset the arm to slope down to the wall.", cite: "P1-3", symptom: SLOW, shows: { listen: "Slow", level: "Falls to the trap" } },
  { id: "clogged", name: "Clogged trap", fix: "Take the trap apart and clean it.", cite: "P1-2", symptom: SLOW, shows: { listen: "Slow" } },
  { id: "washer-top", name: "Washer reversed at the tailpiece", fix: "Turn the washer: tapered side to the fitting.", cite: "P1-1", symptom: WET, shows: { "joint-top": "Wet" } },
  { id: "washer-arm", name: "Washer reversed at the trap arm", fix: "Turn the washer: tapered side to the fitting.", cite: "P1-1", symptom: WET, shows: { "joint-arm": "Wet" } },
];
const drainFault = (id: string) => {
  const f = DRAIN_FAULTS.find((x) => x.id === id);
  if (!f) throw new Error(`No fault ${id}`);
  return f;
};

export const DRAIN_MODEL: FaultModel = {
  faults: DRAIN_FAULTS,
  tests: Object.keys(DRAIN_CHECKS),
  symptom: (f) => drainFault(f).symptom,
  read(f, test) {
    if (!(test in DRAIN_CHECKS)) throw new Error(`No check ${test}`);
    return drainFault(f).shows[test as DrainCheck] ?? FINE[test as DrainCheck];
  },
};
