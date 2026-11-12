/**
 * The two practice activities. The checks are plain code against an answer key
 * that comes from the lesson pages, so a model never decides whether work is right.
 */

// ---------------------------------------------------------------- electrical
export const WIRE_LABELS = ["line", "neutral", "switch leg", "re-identified line", "bond"] as const;
export type WireLabel = (typeof WIRE_LABELS)[number];

export interface BoardWire {
  id: string;
  box: "light" | "switch";
  cable: "supply" | "loop";
  insulation: "black" | "white" | "white, black tape" | "bare";
  key: WireLabel;
  cite: string; // page that explains this conductor
  hint: Partial<Record<WireLabel, string>>; // feedback for a specific wrong label
}

export const BOARD: BoardWire[] = [
  {
    id: "L1",
    box: "light",
    cable: "supply",
    insulation: "black",
    key: "line",
    cite: "E2-2",
    hint: { "switch leg": "The supply cable's black comes from the panel, so it is always live: that is the line, not the switch leg." },
  },
  {
    id: "L2",
    box: "light",
    cable: "supply",
    insulation: "white",
    key: "neutral",
    cite: "E2-3",
    hint: { "re-identified line": "This white is in the supply cable and goes straight to the lamp holder's silver screw. It stays a neutral." },
  },
  {
    id: "L3",
    box: "light",
    cable: "loop",
    insulation: "white, black tape",
    key: "re-identified line",
    cite: "E2-3",
    hint: { neutral: "In a switch loop this white carries line voltage down to the switch. That is why it has black tape: it is re-identified." },
  },
  {
    id: "L4",
    box: "light",
    cable: "loop",
    insulation: "black",
    key: "switch leg",
    cite: "E2-3",
    hint: { line: "The loop cable's black brings power back from the switch to the lamp holder. It is only live when the switch is on: the switch leg." },
  },
  { id: "L5", box: "light", cable: "supply", insulation: "bare", key: "bond", cite: "E2-2", hint: {} },
  {
    id: "S1",
    box: "switch",
    cable: "loop",
    insulation: "white, black tape",
    key: "re-identified line",
    cite: "E2-3",
    hint: { neutral: "There is no neutral in the switch box of a switch loop. This taped white brings line voltage to the switch." },
  },
  {
    id: "S2",
    box: "switch",
    cable: "loop",
    insulation: "black",
    key: "switch leg",
    cite: "E2-3",
    hint: { line: "In the switch box the black leaves the switch and goes back up to the light: it is the switch leg." },
  },
  {
    id: "S3",
    box: "switch",
    cable: "loop",
    insulation: "bare",
    key: "bond",
    cite: "E2-5",
    hint: {},
  },
];

export interface WireResult {
  wireId: string;
  given: WireLabel | null;
  correct: boolean;
  expected: WireLabel;
  feedback?: string;
  cite: string;
}

export function checkBoard(labels: Record<string, WireLabel | null | undefined>): {
  score: number;
  total: number;
  results: WireResult[];
} {
  const results = BOARD.map((w): WireResult => {
    const given = labels[w.id] ?? null;
    const correct = given === w.key;
    let feedback: string | undefined;
    if (!correct) {
      feedback = given
        ? (w.hint[given] ?? `Not ${given}. Re-read page ${w.cite} and look at which cable this conductor belongs to.`)
        : "No label yet.";
    }
    return { wireId: w.id, given, correct, expected: w.key, feedback, cite: w.cite };
  });
  return { score: results.filter((r) => r.correct).length, total: BOARD.length, results };
}

/** Map a learner's handwritten label ("SW leg", "ground", "N") to one of the five labels. */
export function normaliseLabel(raw: string): WireLabel | null {
  const s = raw.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/(re ?id|re ?identified|reid|taped|marked)/.test(s)) return "re-identified line";
  if (/(switch ?leg|sw ?leg|switched|leg)/.test(s)) return "switch leg";
  if (/(bond|ground|gnd|earth|bare)/.test(s)) return "bond";
  if (/^(n|neu|neutral|white neutral)$/.test(s) || s.includes("neutral")) return "neutral";
  if (/^(l|line|hot|supply|feed|live)( hot)?$/.test(s) || s.includes("line")) return "line";
  return null;
}

// ---------------------------------------------------------------- plumbing
export interface Part {
  id: string;
  name: string;
  role: "tailpiece" | "trap" | "trap-arm" | "wall" | "bad";
  note: string;
}

export const PARTS: Part[] = [
  { id: "tailpiece", name: "Tailpiece", role: "tailpiece", note: "Straight pipe from the basket strainer" },
  { id: "dw-tailpiece", name: "Dishwasher tailpiece", role: "tailpiece", note: "Tailpiece with a side branch" },
  { id: "p-trap", name: "P-trap (J-bend)", role: "trap", note: "Holds the water seal" },
  { id: "s-trap", name: "S-trap bend", role: "bad", note: "Turns straight down into the floor" },
  { id: "trap-arm", name: "Trap arm", role: "trap-arm", note: "Horizontal pipe to the wall" },
  { id: "flex", name: "Corrugated flex drain", role: "bad", note: "Bendable ribbed pipe" },
  { id: "san-tee", name: "Sanitary tee (vented)", role: "wall", note: "Wall fitting tied to drain and vent" },
  { id: "elbow", name: "90° elbow into wall", role: "wall", note: "Wall fitting, drain only" },
];

export interface DrainIssue {
  severity: "critical" | "fix";
  message: string;
  cite: string;
}

export function checkDrain(partIds: string[]): { pass: boolean; issues: DrainIssue[] } {
  const parts = partIds.map((id) => PARTS.find((p) => p.id === id)).filter((p): p is Part => !!p);
  const issues: DrainIssue[] = [];
  const idx = (role: Part["role"]) => parts.findIndex((p) => p.role === role);

  if (parts.length === 0) return { pass: false, issues: [{ severity: "fix", message: "Add the first part under the sink.", cite: "P1-4" }] };

  if (parts[0].role !== "tailpiece")
    issues.push({ severity: "fix", message: "Start at the basket strainer with a tailpiece.", cite: "P1-1" });
  if (parts.some((p) => p.id === "flex"))
    issues.push({ severity: "critical", message: "Corrugated flex drain is not permitted: the ridges catch debris and it cannot hold a slope.", cite: "P1-3" });
  if (parts.some((p) => p.id === "s-trap"))
    issues.push({ severity: "critical", message: "An S-trap siphons its own water seal. Use a P-trap and a trap arm to the wall.", cite: "P1-3" });
  if (idx("trap") === -1)
    issues.push({ severity: "critical", message: "Missing trap: without a water seal, sewer gas comes up through the sink.", cite: "P1-2" });
  if (idx("trap") !== -1 && idx("tailpiece") > idx("trap"))
    issues.push({ severity: "fix", message: "The trap goes below the tailpiece, not above it.", cite: "P1-1" });
  if (idx("trap-arm") === -1 && !parts.some((p) => p.id === "s-trap"))
    issues.push({ severity: "fix", message: "Add a trap arm to carry the drain from the trap to the wall.", cite: "P1-1" });
  if (idx("trap-arm") !== -1 && idx("trap") !== -1 && idx("trap-arm") < idx("trap"))
    issues.push({ severity: "fix", message: "The trap arm comes after the trap.", cite: "P1-1" });
  const wall = parts.findIndex((p) => p.role === "wall");
  if (wall === -1) issues.push({ severity: "fix", message: "Finish at the wall with the drain fitting.", cite: "P1-1" });
  else {
    if (wall !== parts.length - 1) issues.push({ severity: "fix", message: "The wall fitting is the last part of the assembly.", cite: "P1-4" });
    if (parts[wall].id === "elbow")
      issues.push({ severity: "critical", message: "A plain elbow has no vent. Without a vent the trap seal can be siphoned: use the vented sanitary tee.", cite: "P1-3" });
  }
  const counts = new Map<string, number>();
  for (const p of parts) counts.set(p.role, (counts.get(p.role) ?? 0) + 1);
  if ((counts.get("trap") ?? 0) > 1) issues.push({ severity: "fix", message: "One fixture needs one trap. Two traps in a row make an air lock.", cite: "P1-2" });

  return { pass: issues.length === 0, issues };
}
