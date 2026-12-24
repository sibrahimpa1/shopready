/**
 * Fault finding as elimination, shared by the wiring and the drain bench. Every
 * fault predicts what every test would read, so a set of readings leaves a set of
 * faults that still fit. A diagnosis counts only when one is left.
 */
export interface Fault {
  id: string;
  name: string;
  fix: string;
  cite: string;
}

export interface FaultModel {
  faults: Fault[];
  tests: string[];
  symptom(fault: string): string;
  read(fault: string, test: string): string;
}

export interface Reading {
  test: string;
  value: string;
}

/** Faults that explain the symptom and every reading so far. */
export function stillFits(m: FaultModel, symptom: string, readings: Reading[]): string[] {
  return m.faults.map((f) => f.id).filter((f) => m.symptom(f) === symptom && readings.every((r) => m.read(f, r.test) === r.value));
}

/** The test expected to leave the fewest candidates. Null when no test can split them. */
export function bestTest(m: FaultModel, candidates: string[]): string | null {
  let best: { test: string; left: number } | null = null;
  for (const test of m.tests) {
    const groups = new Map<string, number>();
    for (const c of candidates) {
      const v = m.read(c, test);
      groups.set(v, (groups.get(v) ?? 0) + 1);
    }
    if (groups.size < 2) continue;
    const left = [...groups.values()].reduce((s, n) => s + n * n, 0) / candidates.length;
    if (!best || left < best.left - 1e-9) best = { test, left };
  }
  return best?.test ?? null;
}

/** Tests a methodical person needs for this fault, always taking the best split. */
export function par(m: FaultModel, fault: string): number {
  const symptom = m.symptom(fault);
  const readings: Reading[] = [];
  for (;;) {
    const test = bestTest(m, stillFits(m, symptom, readings));
    if (!test) return Math.max(1, readings.length);
    readings.push({ test, value: m.read(fault, test) });
  }
}

export interface Diagnosis {
  verdict: "proved" | "unproved" | "wrong";
  readings: (Reading & { ruledOut: string[] })[];
  left: string[]; // what still fitted when they answered
  par: number;
}

/** Judge an answer from the tests alone: readings are recomputed, never taken from the sender. */
export function judge(m: FaultModel, fault: string, tests: string[], answer: string): Diagnosis {
  const symptom = m.symptom(fault);
  const readings: Diagnosis["readings"] = [];
  let left = stillFits(m, symptom, []);
  for (const test of tests) {
    const value = m.read(fault, test);
    const next = left.filter((f) => m.read(f, test) === value);
    readings.push({ test, value, ruledOut: left.filter((f) => !next.includes(f)) });
    left = next;
  }
  const verdict = answer !== fault ? "wrong" : left.length === 1 && tests.length > 0 ? "proved" : "unproved";
  return { verdict, readings, left, par: par(m, fault) };
}
