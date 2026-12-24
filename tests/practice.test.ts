import { beforeEach, describe, expect, it } from "vitest";
import { POST as syncRoute } from "@/app/api/sync/route";
import { ITEMS } from "@/content/items";
import { seedPages } from "@/content/lessons";
import { leadsTo, SKILLS, type SkillId } from "@/content/skills";
import { attemptsOf } from "@/lib/attempts";
import { SOLUTION } from "@/lib/circuit";
import { all, get } from "@/lib/db";
import { estimateAll, estimateSkill, READY, type Attempt, type AttemptKind } from "@/lib/mastery";
import { grade, nextSkills, pickFault, questionRound, Work } from "@/lib/practice";
import { setPageStatus } from "@/lib/store";
import { call, freshApp } from "./helpers/app";

const DAY = 86_400_000;
const T0 = Date.parse("2026-12-01T09:00:00Z");
let n = 0;
const did = (skill: SkillId, day: number, correct = true, over: Partial<Attempt> = {}): Attempt => ({
  id: `a${++n}`, skill, kind: "item" as AttemptKind, ref: `r${n}`, at: new Date(T0 + day * DAY).toISOString(), correct, assisted: false, counts: true, detail: "", ...over,
});
const at = (day: number) => T0 + day * DAY;

describe("content", () => {
  it("every question has a clear answer and a real approved page", () => {
    const approved = new Set(seedPages.filter((p) => p.status === "approved").map((p) => p.id));
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) {
      expect(approved.has(i.page), i.id).toBe(true);
      expect(i.options[i.answer], i.id).toBeTruthy();
      expect(new Set(i.options).size, i.id).toBe(i.options.length);
    }
  });
  it("the skill graph has no loops and every knowledge skill has two questions or more", () => {
    for (const s of SKILLS) {
      expect(leadsTo(s.id)).not.toContain(s.id);
      if (!s.handsOn) expect(ITEMS.filter((i) => i.skill === s.id).length, s.id).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("mastery", () => {
  it("one lucky answer isn't readiness; several are", () => {
    expect(estimateAll([did("e-safe", 0)], at(0))["e-safe"].state).toBe("learning");
    expect(estimateAll([did("e-safe", 0), did("e-safe", 0), did("e-safe", 0)], at(0))["e-safe"].state).toBe("ready");
  });

  it("answering one question over and over doesn't count as knowing the skill", () => {
    const same = Array.from({ length: 6 }, (_, i) => did("e-safe", i, true, { ref: "i-safe-1" }));
    expect(estimateAll(same, at(6))["e-safe"].state).toBe("learning");
  });

  it("a hands-on skill needs hands-on work", () => {
    const talk = [0, 1, 2, 3].map((d) => did("e-loop", d));
    expect(estimateAll(talk, at(3))["e-loop"].state).not.toBe("ready");
    expect(estimateAll([...talk, did("e-loop", 3, true, { kind: "loop", ref: "loop" })], at(3))["e-loop"].state).toBe("ready");
  });

  it("fades until it is due, and later successes last longer", () => {
    const first = [did("e-safe", 0), did("e-safe", 0), did("e-safe", 0)];
    const e = estimateSkill("e-safe", first, at(0));
    const due = Date.parse(e.dueAt!);
    expect(estimateAll(first, due - 60_000)["e-safe"].state).toBe("ready");
    expect(estimateAll(first, due + 60_000)["e-safe"].state).toBe("due");
    const again = [...first, did("e-safe", 4), did("e-safe", 12)];
    expect(Date.parse(estimateSkill("e-safe", again, at(12)).dueAt!) - at(12)).toBeGreaterThan(2 * (due - at(0)));
  });

  it("a hint is worth less than doing it alone", () => {
    const alone = estimateSkill("e-fault", [did("e-fault", 0, true, { kind: "loop-fault" })], at(0)).p;
    const helped = estimateSkill("e-fault", [did("e-fault", 0, true, { kind: "loop-fault", assisted: true })], at(0)).p;
    expect(helped).toBeLessThan(alone);
    expect(helped).toBeGreaterThan(0.15);
  });

  it("gives the same estimate whatever order the results arrive in", () => {
    const work = [did("p-seal", 0), did("p-seal", 1, false), did("p-seal", 2), did("p-seal", 5)];
    const late = [work[3], work[1], work[0], work[2]];
    expect(estimateSkill("p-seal", late, at(6))).toEqual(estimateSkill("p-seal", work, at(6)));
  });

  it("leaves out results whose page has changed", () => {
    const e = estimateSkill("e-safe", [did("e-safe", 0), did("e-safe", 0, true, { counts: false })], at(0));
    expect(e.tries).toBe(1);
  });

  it("locks a skill until everything it needs has been reached once", () => {
    const est = estimateAll([did("e-safe", 0), did("e-safe", 0), did("e-safe", 0)], at(0));
    expect(est["e-lockout"].state).toBe("new");
    expect(est["e-loop"]).toMatchObject({ state: "locked", blockedBy: ["e-dead", "e-names"] });
    expect(est["e-safe"].p).toBeGreaterThan(READY);
  });
});

describe("what to do next", () => {
  it("never suggests a locked skill, and puts a slipping one first", () => {
    const work = [did("e-safe", 0), did("e-safe", 0), did("e-safe", 0)];
    const est = estimateAll(work, at(20));
    const next = nextSkills(est);
    expect(next[0]).toEqual({ skill: "e-safe", why: "Due again" });
    expect(next.map((x) => x.skill)).not.toContain("e-loop");
  });
  it("mixes skills in a round and doesn't repeat a question", () => {
    const round = questionRound(estimateAll([], at(0)), [], ITEMS.map((i) => i.id));
    expect(new Set(round).size).toBe(round.length);
    expect(new Set(round.map((id) => ITEMS.find((i) => i.id === id)!.skill)).size).toBeGreaterThan(1);
  });
  it("leaves out questions that aren't available", () => {
    expect(questionRound(estimateAll([], at(0)), [], ["i-safe-1"])).toEqual(["i-safe-1"]);
  });
  it("moves on to a fault that hasn't been proved yet", () => {
    const first = pickFault("loop-fault", []);
    const proved = [did("e-fault", 0, true, { kind: "loop-fault", ref: first })];
    expect(pickFault("loop-fault", proved)).not.toBe(first);
  });
});

describe("grading", () => {
  const loop = (extra: object[] = []) => Work.parse({ kind: "loop", steps: [...SOLUTION.map(([a, b]) => ({ do: "join", a, b })), { do: "tape", at: "W1" }, { do: "tape", at: "W2" }, ...extra] });
  it("a danger that was undone still counts as a miss", () => {
    expect(grade(loop()).correct).toBe(true);
    expect(grade(loop([{ do: "join", a: "SB", b: "SW" }, { do: "part", a: "SB", b: "SW" }]))).toMatchObject({ correct: false, detail: expect.stringContaining("on the way") });
  });
  it("rejects work that doesn't describe a real board", () => {
    expect(Work.safeParse({ kind: "loop", steps: [{ do: "join", a: "XX", b: "SB" }] }).success).toBe(false);
    expect(Work.safeParse({ kind: "loop-fault", fault: "neutral", tests: ["SB-ZZ:on"], answer: "neutral", hints: 0 }).success).toBe(false);
  });
});

describe("sync", () => {
  beforeEach(() => {
    freshApp();
  });
  const op = (over: object = {}) => ({
    id: crypto.randomUUID(), at: new Date().toISOString(), page: "P1-1", version: 1, work: { kind: "item", item: "i-part-1", choice: 1 }, ...over,
  });
  const send = (ops: unknown[], as = "kim") => call(syncRoute, { as, body: { ops } });

  it("saves once, however often the phone sends it", async () => {
    const before = attemptsOf("kim").length;
    const o = op();
    expect((await send([o])).data.results[0]).toMatchObject({ status: "saved", grade: { correct: true, skill: "p-parts" } });
    expect((await send([o, o])).data.results.map((r: { status: string }) => r.status)).toEqual(["known", "known"]);
    expect(attemptsOf("kim")).toHaveLength(before + 1);
  });

  it("grades on the server and ignores a score sent along", async () => {
    const r = await send([op({ work: { kind: "item", item: "i-part-1", choice: 0 }, correct: true, grade: { correct: true } })]);
    expect(r.data.results[0].grade.correct).toBe(false);
  });

  it("keeps but doesn't count work done against an older page", async () => {
    setPageStatus("P1-1", "rejected", "J. Alvarez");
    const o = op();
    expect((await send([o])).data.results[0]).toMatchObject({ status: "stale", note: expect.stringContaining("withdrawn") });
    expect(attemptsOf("kim").find((a) => a.id === o.id)!.counts).toBe(false);
  });

  it("puts late work where it happened, and caps a clock that runs ahead", async () => {
    const late = op({ at: new Date(Date.now() - 2 * DAY).toISOString() });
    const ahead = op({ at: new Date(Date.now() + 9 * DAY).toISOString() });
    const old = op({ at: "2020-01-01T00:00:00.000Z" });
    const r = await send([late, ahead, old]);
    expect(r.data.results.map((x: { status: string }) => x.status)).toEqual(["saved", "saved", "refused"]);
    expect(get("SELECT at FROM attempts WHERE id = ?", late.id)!.at).toBe(late.at);
    expect(Date.parse(get("SELECT at FROM attempts WHERE id = ?", ahead.id)!.at as string)).toBeLessThanOrEqual(Date.now());
  });

  it("one broken entry doesn't hold up the others", async () => {
    const r = await send([{ id: "x", junk: true }, null, op({ page: "E1-1" }), op()]);
    expect(r.data.results.map((x: { status: string }) => x.status)).toEqual(["refused", "refused", "refused", "saved"]);
  });

  it("won't let one learner take over another's entry", async () => {
    const o = op();
    await send([o], "ben");
    expect((await send([o], "kim")).data.results[0].status).toBe("refused");
    expect(get("SELECT learner_id FROM attempts WHERE id = ?", o.id)!.learner_id).toBe("ben");
  });

  it("is for learners", async () => {
    expect((await send([op()], "j-alvarez")).status).toBe(403);
  });

  it("the demo cohort's history was graded by the same code", () => {
    for (const r of all("SELECT work, correct, skill FROM attempts WHERE kind <> 'shop'")) {
      const g = grade(Work.parse(JSON.parse(r.work as string)));
      expect([g.correct ? 1 : 0, g.skill]).toEqual([r.correct, r.skill]);
    }
  });
});
