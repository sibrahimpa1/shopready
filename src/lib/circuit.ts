/**
 * The switch-loop board as a circuit: 14 points, joints between them, and a switch.
 * Whether the light works, the lamp holder stays live or the breaker trips is worked
 * out from which points end up connected, not matched against one "right" picture.
 */
import type { Fault, FaultModel } from "./diagnose";
import { cap } from "./paragraphs";

export const POINTS = {
  SB: { name: "supply black", box: "light", kind: "black" },
  SW: { name: "supply white", box: "light", kind: "white" },
  SG: { name: "supply bare", box: "light", kind: "bare" },
  LB: { name: "lamp brass screw", box: "light", kind: "brass" },
  LS: { name: "lamp silver screw", box: "light", kind: "silver" },
  W1: { name: "loop white, light box", box: "light", kind: "white" },
  B1: { name: "loop black, light box", box: "light", kind: "black" },
  G1: { name: "loop bare, light box", box: "light", kind: "bare" },
  W2: { name: "loop white, switch box", box: "switch", kind: "white" },
  B2: { name: "loop black, switch box", box: "switch", kind: "black" },
  G2: { name: "loop bare, switch box", box: "switch", kind: "bare" },
  S1: { name: "switch top screw", box: "switch", kind: "brass" },
  S2: { name: "switch bottom screw", box: "switch", kind: "brass" },
  GR: { name: "switch green screw", box: "switch", kind: "green" },
} as const;
export type Point = keyof typeof POINTS;
export const POINT_IDS = Object.keys(POINTS) as Point[];
export type Joint = [Point, Point];

const CABLE: Joint[] = [["W1", "W2"], ["B1", "B2"], ["G1", "G2"]];
export const SOLUTION: Joint[] = [["SB", "W1"], ["SW", "LS"], ["B1", "LB"], ["SG", "G1"], ["W2", "S1"], ["B2", "S2"], ["G2", "GR"]];

/** Which points are connected to each other. */
function nets(joints: Joint[]): (a: Point, b: Point) => boolean {
  const parent = new Map<Point, Point>(POINT_IDS.map((p) => [p, p]));
  const root = (p: Point): Point => {
    let r = p;
    while (parent.get(r) !== r) r = parent.get(r)!;
    return r;
  };
  for (const [a, b] of joints) parent.set(root(a), root(b));
  return (a, b) => root(a) === root(b);
}

export interface Behaviour {
  trips: "neutral" | "bond" | null;
  lit: boolean;
  holderLive: boolean; // a lamp screw at line voltage
}

function behaviour(joined: (a: Point, b: Point) => boolean): Behaviour {
  const trips = joined("SB", "SW") ? "neutral" : joined("SB", "SG") ? "bond" : null;
  const lit = !trips && ((joined("LB", "SB") && joined("LS", "SW")) || (joined("LS", "SB") && joined("LB", "SW")));
  return { trips, lit, holderLive: !trips && (joined("LB", "SB") || joined("LS", "SB")) };
}

// ---------------------------------------------------------------- building
export type Step = { do: "join" | "part"; a: Point; b: Point } | { do: "tape"; at: "W1" | "W2" };

export interface Board {
  joints: Joint[];
  tape: ("W1" | "W2")[];
}

const same = (j: Joint, a: Point, b: Point) => (j[0] === a && j[1] === b) || (j[0] === b && j[1] === a);

export function apply(board: Board, step: Step): Board {
  if (step.do === "tape")
    return { ...board, tape: board.tape.includes(step.at) ? board.tape.filter((t) => t !== step.at) : [...board.tape, step.at] };
  const rest = board.joints.filter((j) => !same(j, step.a, step.b));
  return { ...board, joints: step.do === "join" && step.a !== step.b ? [...rest, [step.a, step.b]] : rest };
}
export const EMPTY: Board = { joints: [], tape: [] };
export const build = (steps: Step[]): Board => steps.reduce(apply, EMPTY);

export interface Finding {
  id: string;
  danger: boolean;
  text: string;
  cite: string;
  points: Point[];
}

export interface BoardCheck {
  off: Behaviour;
  on: Behaviour;
  findings: Finding[];
}

export function checkLoop({ joints, tape }: Board): BoardCheck {
  const offNets = nets([...CABLE, ...joints]);
  const onNets = nets([...CABLE, ...joints, ["S1", "S2"]]);
  const off = behaviour(offNets);
  const on = behaviour(onNets);
  const findings: Finding[] = [];
  const add = (id: string, danger: boolean, text: string, cite: string, points: Point[]) => findings.push({ id, danger, text, cite, points });

  const trip = on.trips ?? off.trips;
  if (trip === "neutral") add("short-neutral", true, "Line and neutral are joined. The breaker would trip.", "E2-2", ["SB", "SW"]);
  if (trip === "bond") add("short-bond", true, "Line is joined to the bond. The breaker would trip.", "E2-2", ["SB", "SG"]);
  if (!trip) {
    if (onNets("GR", "SB")) add("green-live", true, "The green screw is live. Only bare conductors go there.", "E2-3", ["GR"]);
    if (off.lit) add("bypassed", true, "The light stays on with the switch off. Line has to go through the switch.", "E2-2", ["LB", "SB"]);
    else if (off.holderLive) add("switched-neutral", true, "The lamp holder stays live with the switch off. The switch is on the neutral side.", "E2-2", ["LB", "LS"]);
    else if (on.lit && onNets("LS", "SB")) add("reversed", true, "Line reaches the silver screw. It belongs on brass.", "E2-3", ["LS", "LB"]);
    if (!on.lit) {
      if (!onNets("LS", "SW")) add("no-neutral", false, "The silver screw has no path to the supply neutral.", "E2-3", ["LS", "SW"]);
      if (!onNets("LB", "SB")) add("no-line", false, "No path from supply line, through the switch, to the brass screw.", "E2-3", ["SB", "LB"]);
    }
    if (offNets("B1", "SB") && !offNets("W1", "SB")) add("swapped", false, "Line goes down the white in this lesson, and the black brings it back.", "E2-3", ["W1", "B1"]);
    const bare = (["W1", "W2"] as const).filter((w) => !tape.includes(w));
    if (onNets("W1", "SB") && bare.length) add("tape", false, `The white carries line. Tape it at the ${bare.map((b) => POINTS[b].box).join(" and the ")} box.`, "E2-3", bare);
  }
  const loose = (["GR", "G1"] as const).filter((p) => !onNets(p, "SG"));
  if (loose.length) add("bond", false, loose.includes("G1") ? "Join the bare conductors in the light box." : "The switch's green screw isn't bonded.", loose.includes("G1") ? "E2-3" : "E2-5", loose);
  return { off, on, findings };
}

/** The danger a single step introduced, if any. Shown right away; the rest waits for "Check". */
export function slip(before: Board, step: Step): Finding | null {
  const had = new Set(checkLoop(before).findings.map((f) => f.id));
  return checkLoop(apply(before, step)).findings.find((f) => f.danger && !had.has(f.id)) ?? null;
}

export function gradeLoop(steps: Step[]): BoardCheck & { pass: boolean; slips: Finding[] } {
  const slips: Finding[] = [];
  let board = EMPTY;
  for (const s of steps) {
    const f = slip(board, s);
    if (f) slips.push(f);
    board = apply(board, s);
  }
  const check = checkLoop(board);
  return { ...check, pass: check.findings.length === 0, slips };
}

// ---------------------------------------------------------------- fault finding
interface LoopFault extends Fault {
  cut?: Joint;
  touch?: Joint;
  contacts?: "never" | "always";
}

export const LOOP_FAULTS: LoopFault[] = [
  { id: "line-joint", name: "Loose joint: supply black to loop white", fix: "Remake the marrette in the light box.", cite: "E3-2", cut: ["SB", "W1"] },
  { id: "neutral", name: "Loose neutral at the silver screw", fix: "Reseat the white under the silver screw.", cite: "E3-2", cut: ["SW", "LS"] },
  { id: "white-broken", name: "Broken white in the loop cable", fix: "Replace the loop cable.", cite: "E3-1", cut: ["W1", "W2"] },
  { id: "black-broken", name: "Broken black in the loop cable", fix: "Replace the loop cable.", cite: "E3-1", cut: ["B1", "B2"] },
  { id: "switch-screw", name: "Loose white at the switch", fix: "Reseat the taped white under the top screw.", cite: "E3-2", cut: ["W2", "S1"] },
  { id: "switch-dead", name: "Switch never closes", fix: "Replace the switch.", cite: "E3-1", contacts: "never" },
  { id: "switch-stuck", name: "Switch never opens", fix: "Replace the switch.", cite: "E3-1", contacts: "always" },
  { id: "pinched", name: "Loop black touching the bare in the switch box", fix: "Trim and separate the conductors.", cite: "E3-2", touch: ["B2", "G2"] },
  { id: "holder", name: "Brass and silver touching in the lamp holder", fix: "Replace the lamp holder.", cite: "E3-2", touch: ["LB", "LS"] },
  { id: "green-loose", name: "Loose bond at the green screw", fix: "Reseat the pigtail under the green screw.", cite: "E2-5", cut: ["G2", "GR"] },
  { id: "bare-broken", name: "Broken bare in the loop cable", fix: "Replace the loop cable.", cite: "E3-1", cut: ["G1", "G2"] },
];

function faulty(id: string, on: boolean): (a: Point, b: Point) => boolean {
  const f = LOOP_FAULTS.find((x) => x.id === id);
  if (!f) throw new Error(`No fault ${id}`);
  const joints = [...CABLE, ...SOLUTION].filter(([a, b]) => !(f.cut && same(f.cut, a, b)));
  if (f.touch) joints.push(f.touch);
  if (f.contacts === "always" || (on && f.contacts !== "never")) joints.push(["S1", "S2"]);
  return nets(joints);
}

/** A test is "A-B:off" or "A-B:on": tester on A and B, switch in that position. */
export const loopTest = (a: Point, b: Point, on: boolean) => `${[a, b].sort((x, y) => POINT_IDS.indexOf(x) - POINT_IDS.indexOf(y)).join("-")}:${on ? "on" : "off"}`;

export function readLoopTest(test: string): { a: Point; b: Point; on: boolean } | null {
  const m = /^([A-Z0-9]{2})-([A-Z0-9]{2}):(on|off)$/.exec(test);
  if (!m || !(m[1] in POINTS) || !(m[2] in POINTS) || m[1] === m[2]) return null;
  return { a: m[1] as Point, b: m[2] as Point, on: m[3] === "on" };
}

export function describeTest(test: string): string {
  const { a, b, on } = readLoopTest(test)!;
  return `${cap(POINTS[a].name)} to ${POINTS[b].name}, switch ${on ? "on" : "off"}`;
}

export const LOOP_MODEL: FaultModel = {
  faults: LOOP_FAULTS,
  tests: POINT_IDS.flatMap((a, i) => POINT_IDS.slice(i + 1).flatMap((b) => [loopTest(a, b, true), loopTest(a, b, false)])),
  symptom(fault) {
    const on = behaviour(faulty(fault, true));
    const off = behaviour(faulty(fault, false));
    if (on.trips || off.trips) return "Breaker trips when the switch goes on";
    if (off.lit) return "Light stays on";
    if (!on.lit) return "Light never comes on";
    return "Light works, bond check fails";
  },
  // The lamp is out and the supply is locked out and disconnected, so only copper gives a reading.
  read(fault, test) {
    const t = readLoopTest(test);
    if (!t) throw new Error(`No test ${test}`);
    return faulty(fault, t.on)(t.a, t.b) ? "Connected" : "Open";
  },
};
