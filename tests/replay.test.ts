/** Playing an attempt back: every step from what the phone sent, and who else slipped the same way. */
import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/attempts/[id]/route";
import { POST as syncRoute } from "@/app/api/sync/route";
import { DELETE as undoCheck } from "@/app/api/shop-checks/[id]/route";
import { POST as checkPost } from "@/app/api/shop-checks/route";
import { SOLUTION, type Step } from "@/lib/circuit";
import { all, get, run } from "@/lib/db";
import { grade, pageFor, Work } from "@/lib/practice";
import { firstSlip, framesOf, slipOf } from "@/lib/replay";
import { pageById } from "@/lib/store";
import { call, freshApp } from "./helpers/app";

const right: Step[] = [...SOLUTION.map(([a, b]): Step => ({ do: "join", a, b })), { do: "tape", at: "W1" }, { do: "tape", at: "W2" }];
const crossed: Step[] = [right[0], { do: "join", a: "SB", b: "SW" }, { do: "part", a: "SB", b: "SW" }, ...right.slice(1)];
const loop = (steps: Step[]): Work => ({ kind: "loop", steps });

describe("frames", () => {
  it("shows the board after each step, and stops on the danger even though it was put right", () => {
    const f = framesOf(loop(crossed))!;
    expect(f).toHaveLength(crossed.length + 1);
    expect(f[0].board!.joints).toEqual([["SB", "W1"]]);
    expect(firstSlip(f)).toBe(1);
    expect(f[1]).toMatchObject({ tone: "bad", notes: ["Line and neutral are joined. The breaker would trip."] });
    expect(f[2].title).toBe("Removed: supply black to supply white");
    expect(f[2].board!.joints).toEqual([["SB", "W1"]]);
    expect(f.at(-1)).toMatchObject({ title: "Checked: it works", tone: "good", board: { lamp: "lit", switchOn: true } });
  });

  it("says when tape came off again", () => {
    const f = framesOf(loop([...right, { do: "tape", at: "W2" }]))!;
    expect(f.at(-2)!.title).toBe("Took the tape off the white, switch box");
    expect(f.at(-1)).toMatchObject({ title: "Checked: 1 to fix", tone: "warn" });
  });

  it("counts down the faults that still fit, and flags a test that taught nothing", () => {
    const f = framesOf({ kind: "drain-fault", fault: "no-vent", tests: ["seal", "wall"], answer: "no-vent", hints: 0 })!;
    expect(f[0]).toMatchObject({ title: "Sewer smell the day after use", notes: ["3 faults fit"] });
    expect(f[1]).toMatchObject({ value: "Low", tone: "warn", notes: ["Ruled out nothing"] });
    expect(f[2].notes[1]).toBe("1 still fits");
    expect(f[3]).toMatchObject({ tone: "good" });
    const guess = framesOf({ kind: "drain-fault", fault: "no-vent", tests: [], answer: "s-trap", hints: 0 })!;
    expect(guess).toHaveLength(2);
    expect(guess[1]).toMatchObject({ tone: "bad", notes: [expect.stringContaining("It was: plain elbow"), expect.stringContaining("Still fitted")] });
  });

  it("builds a drain part by part, and copes with an empty one", () => {
    const f = framesOf({ kind: "drain", parts: ["tailpiece", "s-trap"], slope: "level", washer: "fitting" })!;
    expect(f.map((x) => x.drain!.parts.length)).toEqual([1, 2, 2]);
    expect(f[2].drain!.run!.seal).toBe("siphoned");
    expect(framesOf({ kind: "drain", parts: [], slope: "level", washer: "nut" })).toHaveLength(1);
    expect(framesOf({ kind: "label", labels: {} })![0].title).toBe("Labelled 0 of 8");
    expect(framesOf({ kind: "item", item: "i-part-1", choice: 0 })).toBeNull();
  });

  it("agrees with the grader on every attempt in the demo data", () => {
    freshApp();
    const rows = all("SELECT work, correct FROM attempts WHERE kind NOT IN ('item', 'shop')");
    expect(rows.length).toBeGreaterThan(20);
    for (const r of rows) {
      const work = Work.parse(JSON.parse(r.work as string));
      const f = framesOf(work)!;
      expect(slipOf(work) === null).toBe(r.correct === 1);
      expect(grade(work).correct).toBe(r.correct === 1);
      // A miss always has somewhere to stop.
      if (r.correct !== 1) expect(f.some((x) => x.tone === "bad" || x.tone === "warn")).toBe(true);
    }
  });
});

describe("who may see it", () => {
  beforeEach(() => {
    freshApp();
    run("DELETE FROM attempts");
  });
  const save = async (as: string, work: Work, days = 0) => {
    const id = crypto.randomUUID();
    const page = pageFor(work);
    const r = await call(syncRoute, { as, body: { ops: [{ id, at: new Date(Date.now() - days * 86_400_000).toISOString(), page, version: pageById(page)!.version, work }] } });
    expect(r.data.results[0].status).toBe("saved");
    return id;
  };
  const open = (as: string | undefined, id: string) => call(GET, { as, params: { id } });

  it("gives an instructor the steps and the others who slipped the same way, latest first", async () => {
    const kim = await save("kim", loop(crossed));
    await save("kim", loop(crossed));
    await save("ben", loop(crossed), 3);
    const ben = await save("ben", loop(crossed), 2);
    const dev = await save("dev", loop(crossed), 1);
    await save("amara", loop(crossed), 31);
    await save("grace", loop(right.slice(0, -1)));
    await save("luca", loop(right));
    const r = await open("j-alvarez", kim);
    expect(r.data).toMatchObject({ learner: "Kim Nguyen", skill: "e-loop", work: loop(crossed) });
    expect(r.data.same.map((s: { id: string }) => s.id)).toEqual([dev, ben]);
    expect((await open("j-alvarez", await save("isla", loop(right)))).data.same).toEqual([]);
  });

  it("keeps it from learners and strangers", async () => {
    const id = await save("kim", loop(crossed));
    expect((await open("ben", id)).status).toBe(403);
    expect((await open("kim", id)).status).toBe(403);
    expect((await open(undefined, id)).status).toBe(401);
  });

  it("has nothing for questions, shop checks and unknown ids", async () => {
    const item = await save("kim", { kind: "item", item: "i-part-1", choice: 0 });
    const shop = crypto.randomUUID();
    await call(checkPost, { as: "j-alvarez", body: { id: shop, learner: "kim", skill: "p-parts", passed: false, seen: "Not yet" } });
    expect(get("SELECT 1 AS n FROM attempts WHERE id = ?", shop)).toBeTruthy();
    for (const id of [item, shop, "nope", "' OR 1=1 --"]) expect((await open("j-alvarez", id)).status).toBe(404);
    await call(undoCheck, { as: "j-alvarez", method: "DELETE", params: { id: shop } });
  });
});
