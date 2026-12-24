/**
 * An attempt, played back. The phone sends what was done and in which order, so every
 * step can be worked out again: the board after each joint, or what each test ruled out.
 */
import { BOARD, checkBoard, PARTS, type WireLabel } from "./activities";
import { apply, checkLoop, describeTest, EMPTY, gradeLoop, LOOP_MODEL, POINTS, readLoopTest, slip, SOLUTION, type Joint, type Point, type Step } from "./circuit";
import { judge } from "./diagnose";
import { DRAIN_CHECKS, DRAIN_MODEL, gradeDrain, type DrainCheck, type DrainRun } from "./drain";
import { cap } from "./paragraphs";
import type { Work } from "./practice";

export type Tone = "good" | "warn" | "bad";
export interface Frame {
  title: string;
  value?: string; // what a test read
  notes: string[];
  tone?: Tone; // set where something was learned or went wrong
  cite?: string;
  board?: { joints: Joint[]; tape: ("W1" | "W2")[]; switchOn: boolean; lamp: "out" | "off" | "lit"; marks: Partial<Record<Point, { text?: string; tone?: "picked" | "bad" | "good" }>> };
  drain?: { parts: string[]; slope: string; run?: DrainRun };
}

/** The label task names conductors by box; the board drawing names them by cable. */
export const POINT_OF: Record<string, Point> = { L1: "SB", L2: "SW", L3: "W1", L4: "B1", L5: "SG", S1: "W2", S2: "B2", S3: "G2" };
export const SHORT: Record<WireLabel, string> = { line: "Line", neutral: "Neutral", "switch leg": "Switch leg", "re-identified line": "Re-id line", bond: "Bond" };

const mark = (points: readonly Point[], tone: "picked" | "bad") => Object.fromEntries(points.map((p) => [p, { tone }]));
const COMPLETE = { joints: SOLUTION, tape: ["W1", "W2"] as ("W1" | "W2")[] };
const SINK = { parts: ["tailpiece", "p-trap", "trap-arm", "san-tee"], slope: "wall" };

function loopFrames(steps: Step[]): Frame[] {
  let board = EMPTY;
  const frames = steps.map((s): Frame => {
    const danger = slip(board, s);
    const was = board.tape;
    board = apply(board, s);
    const title =
      s.do === "tape"
        ? `${was.includes(s.at) ? "Took the tape off" : "Taped"} the white, ${POINTS[s.at].box} box`
        : `${s.do === "part" ? "Removed: " : ""}${s.do === "part" ? POINTS[s.a].name : cap(POINTS[s.a].name)} to ${POINTS[s.b].name}`;
    return {
      title,
      notes: danger ? [danger.text] : [],
      ...(danger ? { tone: "bad" as const, cite: danger.cite } : {}),
      board: { ...board, switchOn: false, lamp: "off", marks: { ...mark(s.do === "tape" ? [s.at] : [s.a, s.b], "picked"), ...mark(danger?.points ?? [], "bad") } },
    };
  });
  const end = checkLoop(board);
  const pass = end.findings.length === 0;
  return [
    ...frames,
    {
      title: pass ? "Checked: it works" : `Checked: ${end.findings.length} to fix`,
      notes: end.findings.map((f) => f.text),
      tone: pass ? "good" : end.findings.some((f) => f.danger) ? "bad" : "warn",
      cite: end.findings[0]?.cite,
      board: { ...board, switchOn: true, lamp: end.on.lit ? "lit" : "off", marks: mark(end.findings.flatMap((f) => f.points), "bad") },
    },
  ];
}

function faultFrames(work: Extract<Work, { kind: "loop-fault" | "drain-fault" }>): Frame[] {
  const loop = work.kind === "loop-fault";
  const m = loop ? LOOP_MODEL : DRAIN_MODEL;
  const name = (id: string) => m.faults.find((f) => f.id === id)!.name;
  const names = (xs: string[]) => xs.map(name).join("; ").toLowerCase();
  const d = judge(m, work.fault, work.tests, work.answer);
  const picture = (test?: string): Partial<Frame> => {
    if (!loop) return { drain: SINK };
    const t = test ? readLoopTest(test) : null;
    return { board: { ...COMPLETE, switchOn: !!t?.on, lamp: "out", marks: t ? mark([t.a, t.b], "picked") : {} } };
  };
  let left = m.faults.filter((f) => m.symptom(f.id) === m.symptom(work.fault)).length;
  const truth = m.faults.find((f) => f.id === work.fault)!;
  return [
    { title: m.symptom(work.fault), notes: [`${left} faults fit`], ...picture() },
    ...d.readings.map((r): Frame => {
      left -= r.ruledOut.length;
      return {
        title: loop ? describeTest(r.test) : DRAIN_CHECKS[r.test as DrainCheck],
        value: r.value,
        notes: r.ruledOut.length ? [`Ruled out: ${names(r.ruledOut)}`, `${left} still ${left === 1 ? "fits" : "fit"}`] : ["Ruled out nothing"],
        ...(r.ruledOut.length ? {} : { tone: "warn" as const }),
        ...picture(r.test),
      };
    }),
    {
      title: `Answered: ${name(work.answer).toLowerCase()}`,
      notes: [
        ...(d.verdict === "wrong" ? [`It was: ${truth.name.toLowerCase()}`] : d.verdict === "proved" ? ["Found and proved"] : ["Right, but not proved"]),
        ...(d.left.length > 1 ? [`Still fitted: ${names(d.left)}`] : []),
        ...(d.verdict === "proved" && d.par < work.tests.length ? [`It can be done in ${d.par}`] : []),
      ],
      tone: d.verdict === "proved" ? "good" : d.verdict === "wrong" ? "bad" : "warn",
      cite: truth.cite,
      ...picture(),
    },
  ];
}

/** Every step of a bench task, in order. Null for a question, which has only an answer. */
export function framesOf(work: Work): Frame[] | null {
  switch (work.kind) {
    case "item":
      return null;
    case "loop":
      return loopFrames(work.steps as Step[]);
    case "drain": {
      const { issues, pass, run } = gradeDrain(work);
      const arm = { wall: "to the wall", level: "level", trap: "to the trap" }[work.slope];
      return [
        ...work.parts.map((id, i): Frame => ({ title: PARTS.find((p) => p.id === id)!.name, notes: [], drain: { parts: work.parts.slice(0, i + 1), slope: work.slope } })),
        {
          title: pass ? "Ran water: it holds" : `Ran water: ${issues.length} to fix`,
          notes: [...issues.map((i) => i.message), ...(pass ? [`Arm ${arm}, washers toward the fitting`] : [])],
          tone: pass ? "good" : issues.some((i) => i.severity === "critical") ? "bad" : "warn",
          cite: issues[0]?.cite,
          drain: { parts: work.parts, slope: work.slope, run },
        },
      ];
    }
    case "label": {
      const r = checkBoard(work.labels);
      const missed = r.results.filter((x) => !x.correct);
      const text = (id: string) => (work.labels[id] ? SHORT[work.labels[id]!] : undefined);
      return [
        {
          title: `Labelled ${r.score} of ${r.total}`,
          notes: missed.map((x) => {
            const w = BOARD.find((b) => b.id === x.wireId)!;
            return `${cap(w.insulation)}, ${w.box} box. ${x.feedback}`;
          }),
          tone: missed.length ? "warn" : "good",
          cite: missed[0]?.cite,
          board: { ...COMPLETE, switchOn: false, lamp: "off", marks: Object.fromEntries(r.results.map((x) => [POINT_OF[x.wireId], { text: text(x.wireId), tone: x.correct ? "good" : "bad" }])) },
        },
      ];
    }
    default:
      return faultFrames(work);
  }
}

/** Where to open it: the first thing that went wrong, else the start. */
export const firstSlip = (frames: Frame[]): number => Math.max(0, frames.findIndex((f) => f.tone === "bad" || f.tone === "warn"));

/** The mistake an attempt turned on, as a key, so the same one can be found in other people's work. Null when there was none. */
export function slipOf(work: Work): string | null {
  switch (work.kind) {
    case "item":
      return null;
    case "loop": {
      const r = gradeLoop(work.steps as Step[]);
      return (r.slips[0] ?? r.findings[0])?.id ?? null;
    }
    case "drain":
      return gradeDrain(work).issues[0]?.message ?? null;
    case "label":
      return checkBoard(work.labels).results.find((r) => !r.correct)?.wireId ?? null;
    default: {
      const { verdict } = judge(work.kind === "loop-fault" ? LOOP_MODEL : DRAIN_MODEL, work.fault, work.tests, work.answer);
      return verdict === "proved" ? null : verdict === "unproved" ? "unproved" : work.fault;
    }
  }
}
