/**
 * Pilot readout: pre/post quiz for the pilot cohort (with ShopReady) against the
 * last intake (same quiz, no tutor). The quiz scores are SAMPLE data generated
 * from a fixed seed so the page shows what the real readout will look like;
 * the tutor usage numbers come from the live store.
 */
import { listEscalations, listEvents } from "./store";

export const QUIZ_ITEMS = [
  { id: "q1", topic: "Why a fixture needs a trap", page: "P1-2" },
  { id: "q2", topic: "S-traps and flex drains", page: "P1-3" },
  { id: "q3", topic: "Order of sink drain parts", page: "P1-1" },
  { id: "q4", topic: "Re-identifying the white conductor", page: "E2-3" },
  { id: "q5", topic: "Switch on the hot, never the neutral", page: "E2-2" },
  { id: "q6", topic: "Live-dead-live testing", page: "E1-3" },
  { id: "q7", topic: "What is supervised-only", page: "E1-1" },
  { id: "q8", topic: "Bonding at the switch", page: "E2-3" },
] as const;

interface Learner {
  id: string;
  pre: boolean[];
  post: boolean[];
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function cohort(seed: number, n: number, preP: number[], postP: number[]): Learner[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const ability = (r() - 0.5) * 0.3;
    return {
      id: `L${String(i + 1).padStart(2, "0")}`,
      pre: preP.map((p) => r() < Math.min(0.97, Math.max(0.03, p + ability))),
      post: postP.map((p) => r() < Math.min(0.97, Math.max(0.03, p + ability))),
    };
  });
}

// Per-item probability of a correct answer (sample assumptions, see README).
const LAST_INTAKE = cohort(11, 18, [0.35, 0.2, 0.45, 0.15, 0.4, 0.3, 0.55, 0.35], [0.7, 0.45, 0.75, 0.4, 0.65, 0.6, 0.8, 0.55]);
const PILOT = cohort(29, 16, [0.35, 0.25, 0.4, 0.15, 0.35, 0.3, 0.5, 0.3], [0.85, 0.75, 0.85, 0.75, 0.85, 0.8, 0.9, 0.7]);

const pct = (xs: boolean[]) => (xs.filter(Boolean).length / xs.length) * 100;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};

function summarise(c: Learner[]) {
  const pre = c.map((l) => pct(l.pre));
  const post = c.map((l) => pct(l.post));
  const gains = post.map((p, i) => p - pre[i]);
  // Hake's normalised gain: share of the possible improvement that was achieved.
  const normGain = mean(c.map((_, i) => (pre[i] >= 100 ? 0 : (post[i] - pre[i]) / (100 - pre[i]))));
  return {
    n: c.length,
    pre: mean(pre),
    post: mean(post),
    gain: mean(gains),
    gainSd: sd(gains),
    normGain,
    items: QUIZ_ITEMS.map((q, k) => ({
      ...q,
      pre: pct(c.map((l) => l.pre[k])),
      post: pct(c.map((l) => l.post[k])),
    })),
    distribution: post,
  };
}

export function pilotReadout() {
  const last = summarise(LAST_INTAKE);
  const pilot = summarise(PILOT);
  // Effect size of the difference in gains (Cohen's d, pooled SD).
  const pooled = Math.sqrt(
    ((last.n - 1) * last.gainSd ** 2 + (pilot.n - 1) * pilot.gainSd ** 2) / (last.n + pilot.n - 2),
  );
  const d = (pilot.gain - last.gain) / pooled;

  const events = listEvents();
  const esc = listEscalations();
  const count = (t: string) => events.filter((e) => e.type === t).length;
  const asked = count("ask");
  return {
    last,
    pilot,
    effectSize: d,
    usage: {
      asked,
      answered: count("answered"),
      escalated: count("escalated"),
      safetyGates: count("safety_gate"),
      activities: count("activity"),
      openEscalations: esc.filter((e) => e.status === "open").length,
      answeredEscalations: esc.filter((e) => e.status === "answered").length,
    },
    instructorHoursPerWeek: 2,
  };
}

export type PilotReadout = ReturnType<typeof pilotReadout>;
