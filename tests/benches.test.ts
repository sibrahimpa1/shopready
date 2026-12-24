import { describe, expect, it } from "vitest";
import { seedPages } from "@/content/lessons";
import { apply, build, checkLoop, EMPTY, gradeLoop, LOOP_FAULTS, LOOP_MODEL, slip, SOLUTION, type Joint, type Step } from "@/lib/circuit";
import { bestTest, judge, par, stillFits, type FaultModel } from "@/lib/diagnose";
import { DRAIN_FAULTS, DRAIN_MODEL, gradeDrain, runWater, type DrainBuild } from "@/lib/drain";

const TAPE: Step[] = [{ do: "tape", at: "W1" }, { do: "tape", at: "W2" }];
const join = (...js: Joint[]): Step[] => js.map(([a, b]) => ({ do: "join", a, b }));
const good = [...join(...SOLUTION), ...TAPE];
const without = (a: string, b: string) => SOLUTION.filter((j) => !(j[0] === a && j[1] === b));
const ids = (steps: Step[]) => checkLoop(build(steps)).findings.map((f) => f.id);

describe("switch-loop circuit", () => {
  it("passes the lesson's wiring in any order", () => {
    expect(gradeLoop(good)).toMatchObject({ pass: true, slips: [], off: { lit: false, holderLive: false }, on: { lit: true } });
    expect(gradeLoop([...good].reverse()).pass).toBe(true);
  });

  it("accepts either brass screw for the line", () => {
    const flipped = [...without("W2", "S1").filter((j) => j[0] !== "B2"), ["W2", "S2"], ["B2", "S1"]] as Joint[];
    expect(gradeLoop([...join(...flipped), ...TAPE]).pass).toBe(true);
  });

  it.each<[string, Step[], string]>([
    ["switch on the neutral", join(["SB", "LB"], ["SW", "W1"], ["B1", "LS"], ["W2", "S1"], ["B2", "S2"], ["SG", "G1"], ["G2", "GR"]), "switched-neutral"],
    ["switch bypassed", [...good, ...join(["SB", "LB"])], "bypassed"],
    ["line to neutral", [...good, ...join(["SB", "SW"])], "short-neutral"],
    ["line to bond", [...good, ...join(["W1", "G1"])], "short-bond"],
    ["brass and silver swapped", [...join(...without("SW", "LS").filter((j) => j[1] !== "LB"), ["SW", "LB"], ["B1", "LS"]), ...TAPE], "reversed"],
    ["black on the green screw", [...join(...without("G2", "GR").filter((j) => j[0] !== "W2"), ["W2", "GR"]), ...TAPE], "green-live"],
    ["white left untaped", join(...SOLUTION), "tape"],
    ["green screw left loose", [...join(...without("G2", "GR")), ...TAPE], "bond"],
  ])("finds %s", (_, steps, id) => {
    expect(ids(steps)).toContain(id);
    expect(gradeLoop(steps).pass).toBe(false);
  });

  it("speaks up on the step that creates a danger, and remembers it after it is undone", () => {
    const half = build(join(["SB", "W1"]));
    expect(slip(half, { do: "join", a: "SW", b: "W1" })?.id).toBe("short-neutral");
    expect(slip(half, { do: "join", a: "SW", b: "LS" })).toBeNull();
    const r = gradeLoop([...good, { do: "join", a: "SB", b: "SW" }, { do: "part", a: "SW", b: "SB" }]);
    expect(r.pass).toBe(true);
    expect(r.slips.map((s) => s.id)).toEqual(["short-neutral"]);
  });

  it("joining twice changes nothing and parting puts it back", () => {
    const once = apply(EMPTY, { do: "join", a: "SB", b: "W1" });
    expect(apply(once, { do: "join", a: "W1", b: "SB" }).joints).toHaveLength(1);
    expect(apply(once, { do: "part", a: "W1", b: "SB" })).toEqual(EMPTY);
  });
});

describe.each<[string, FaultModel]>([
  ["loop", LOOP_MODEL],
  ["drain", DRAIN_MODEL],
])("%s faults", (_, m) => {
  it("every fault can be told apart from every other", () => {
    for (const f of m.faults) {
      const readings = m.tests.map((test) => ({ test, value: m.read(f.id, test) }));
      expect(stillFits(m, m.symptom(f.id), readings)).toEqual([f.id]);
    }
  });

  it("following the suggested tests always ends at the fault", () => {
    for (const f of m.faults) {
      const tests: string[] = [];
      let left = stillFits(m, m.symptom(f.id), []);
      for (let t = bestTest(m, left); t; t = bestTest(m, left)) {
        tests.push(t);
        left = left.filter((c) => m.read(c, t!) === m.read(f.id, t!));
      }
      expect(left).toEqual([f.id]);
      expect(par(m, f.id)).toBeLessThanOrEqual(4);
      expect(judge(m, f.id, tests.length ? tests : [m.tests[0]], f.id).verdict).toBe("proved");
    }
  });

  it("cites pages that exist", () => {
    const pages = new Set(seedPages.filter((p) => p.status === "approved").map((p) => p.id));
    for (const f of m.faults) expect(pages.has(f.cite), f.cite).toBe(true);
  });
});

describe("judging a diagnosis", () => {
  it("a right guess without the readings to back it doesn't count", () => {
    expect(judge(LOOP_MODEL, "neutral", [], "neutral").verdict).toBe("unproved");
    const some = judge(LOOP_MODEL, "neutral", ["W1-W2:off"], "neutral");
    expect(some.verdict).toBe("unproved");
    expect(some.left.length).toBeGreaterThan(1);
    expect(some.readings[0]).toMatchObject({ value: "Connected", ruledOut: ["white-broken"] });
  });
  it("one deciding test is enough", () => {
    expect(judge(LOOP_MODEL, "neutral", ["SW-LS:off"], "neutral").verdict).toBe("proved");
    expect(judge(LOOP_MODEL, "neutral", ["SW-LS:off"], "switch-dead").verdict).toBe("wrong");
  });
  it("a dead switch reads open in both positions", () => {
    expect(LOOP_MODEL.read("switch-dead", "S1-S2:on")).toBe("Open");
    expect(LOOP_MODEL.read("neutral", "S1-S2:on")).toBe("Connected");
    expect(LOOP_MODEL.read("neutral", "S1-S2:off")).toBe("Open");
  });
  it("covers every kind of symptom", () => {
    expect(new Set(LOOP_FAULTS.map((f) => LOOP_MODEL.symptom(f.id))).size).toBe(4);
    expect(new Set(DRAIN_FAULTS.map((f) => f.symptom)).size).toBe(3);
  });
});

describe("sink drain run", () => {
  const right: DrainBuild = { parts: ["tailpiece", "p-trap", "trap-arm", "san-tee"], slope: "wall", washer: "fitting" };
  it("a good drain keeps its seal", () => {
    expect(gradeDrain(right)).toEqual({ pass: true, issues: [], run: { seal: "full", flow: "clear", leaks: false, gas: false } });
  });
  it("shows what each mistake does", () => {
    expect(runWater({ ...right, parts: ["tailpiece", "p-trap", "trap-arm", "elbow"] })).toMatchObject({ seal: "siphoned", gas: true });
    expect(runWater({ ...right, parts: ["tailpiece", "trap-arm", "san-tee"] })).toMatchObject({ seal: "none", gas: true });
    expect(gradeDrain({ ...right, slope: "trap" })).toMatchObject({ pass: false, run: { flow: "slow" } });
    expect(gradeDrain({ ...right, washer: "nut" })).toMatchObject({ pass: false, run: { leaks: true } });
  });
});
