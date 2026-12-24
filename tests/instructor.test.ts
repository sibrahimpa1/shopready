import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as syncRoute } from "@/app/api/sync/route";
import { POST as permitPost } from "@/app/api/permits/route";
import { DELETE as permitDelete } from "@/app/api/permits/[id]/route";
import { POST as checkPost } from "@/app/api/shop-checks/route";
import { DELETE as checkUndo } from "@/app/api/shop-checks/[id]/route";
import { GET as draftGet, POST as draftPost } from "@/app/api/pages/[id]/draft/route";
import { POST as decide } from "@/app/api/pages/[id]/draft/decision/route";
import { PATCH as pagePatch } from "@/app/api/pages/[id]/route";
import { POST as publish } from "@/app/api/shop-sessions/route";
import { DELETE as cancel } from "@/app/api/shop-sessions/[id]/route";
import { POST as reset } from "@/app/api/reset/route";
import { POST as askRoute } from "@/app/api/ask/route";
import { itemById, ITEMS } from "@/content/items";
import { SKILLS, type SkillId } from "@/content/skills";
import { attemptsOf } from "@/lib/attempts";
import { get, run } from "@/lib/db";
import { wordDiff } from "@/lib/diff";
import { estimateAll, type Attempt, type Estimates } from "@/lib/mastery";
import { activePermits, issuePermit, PERMIT_TASKS, permitsOf } from "@/lib/permits";
import { assign, checkPlan, planSession, stationFor, type Setup } from "@/lib/planner";
import { impactOf, loosened, openPractice } from "@/lib/revisions";
import { cohort, mySession, nextSession } from "@/lib/sessions";
import { approvedPages, pageById, questionsOf } from "@/lib/store";
import { call, freshApp } from "./helpers/app";

const id = () => crypto.randomUUID();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Give a learner a clean record: ready in these skills, passed in the shop where named. */
function record(learner: string, ready: SkillId[], shop: SkillId[] = [], at = Date.now() - DAY) {
  run("DELETE FROM attempts WHERE learner_id = ?", learner);
  const put = (skill: SkillId, kind: string, ref: string, n: number) =>
    run(
      "INSERT INTO attempts VALUES (?,?,?,?,?,'{}',?,1,?,?,1,0,'ok','counted',?)",
      id(), learner, skill, kind, ref, SKILLS.find((s) => s.id === skill)!.page, new Date(at + n).toISOString(), new Date(at + n).toISOString(), kind === "shop" ? "R. Okafor" : null,
    );
  for (const s of ready) for (const [n, i] of ITEMS.filter((x) => x.skill === s).entries()) put(s, "item", i.id, n);
  for (const s of shop) put(s, "shop", "shop", 50);
}
const READY_FOR_POWER: [SkillId[], SkillId[]] = [["e-safe", "e-lockout", "e-dead", "e-names", "e-loop"], ["e-loop"]];
const power = PERMIT_TASKS[0];
const permitBody = (learner: string, extra = {}) => ({ learner, task: "power-up", hours: 2, checklist: power.checklist, ...extra });

beforeEach(() => {
  freshApp();
});

describe("shop checks", () => {
  it("writes down what was seen, by whom, and moves the skill", async () => {
    record("kim", READY_FOR_POWER[0]);
    const before = estimateAll(attemptsOf("kim"), Date.now())["e-loop"].state;
    expect(before).not.toBe("ready"); // questions alone don't make a hands-on skill ready
    const r = await call(checkPost, { as: "j-alvarez", body: { id: id(), learner: "kim", skill: "e-loop", passed: true, seen: "Both boxes, taped both ends", by: "Someone" } });
    expect(r.status).toBe(200);
    const last = attemptsOf("kim").at(-1)!;
    expect(last).toMatchObject({ kind: "shop", by: "J. Alvarez", detail: "Both boxes, taped both ends", correct: true });
    expect(estimateAll(attemptsOf("kim"), Date.now())["e-loop"].state).toBe("ready");
  });

  it("needs a note, and the steps before it", async () => {
    record("luca", ["e-safe"]);
    expect((await call(checkPost, { as: "j-alvarez", body: { id: id(), learner: "luca", skill: "e-loop", passed: true, seen: "" } })).status).toBe(400);
    const r = await call(checkPost, { as: "j-alvarez", body: { id: id(), learner: "luca", skill: "e-loop", passed: true, seen: "Looked fine" } });
    expect(r.status).toBe(409);
    expect(r.data.error).toContain("test for dead");
  });

  it("can be taken back the same day by whoever made it, nobody else", async () => {
    record("kim", READY_FOR_POWER[0]);
    const check = id();
    await call(checkPost, { as: "j-alvarez", body: { id: check, learner: "kim", skill: "e-loop", passed: true, seen: "Wired clean" } });
    expect((await call(checkUndo, { as: "r-okafor", method: "DELETE", params: { id: check } })).status).toBe(409);
    expect((await call(checkUndo, { as: "j-alvarez", method: "DELETE", params: { id: check } })).status).toBe(200);
    expect(attemptsOf("kim").some((a) => a.id === check)).toBe(false);
  });

  it("a learner can't make one, directly or through practice sync", async () => {
    expect((await call(checkPost, { as: "kim", body: { id: id(), learner: "kim", skill: "e-loop", passed: true, seen: "I did it" } })).status).toBe(403);
    const r = await call(syncRoute, { as: "kim", body: { ops: [{ id: id(), at: new Date().toISOString(), page: "E2-3", version: 1, work: { kind: "shop", seen: "I did it" } }] } });
    expect(r.data.results?.[0]?.status ?? "refused").toBe("refused");
    expect(attemptsOf("kim").some((a) => a.kind === "shop" && a.detail === "I did it")).toBe(false);
  });
});

describe("permits", () => {
  it("is refused until every requirement is met, whatever the request claims", async () => {
    record("kim", ["e-safe", "e-lockout"]);
    const r = await call(permitPost, { as: "j-alvarez", body: { ...permitBody("kim"), requirements: [], override: true } });
    expect(r.status).toBe(409);
    expect(r.data.error).toContain("test for dead");
    record("kim", READY_FOR_POWER[0]); // all but the shop check
    expect((await call(permitPost, { as: "j-alvarez", body: permitBody("kim") })).data.error).toContain("seen in the shop");
  });

  it("needs the whole checklist and a time within the limit", async () => {
    record("kim", ...READY_FOR_POWER);
    expect((await call(permitPost, { as: "j-alvarez", body: permitBody("kim", { checklist: power.checklist.slice(1) }) })).status).toBe(409);
    expect((await call(permitPost, { as: "j-alvarez", body: permitBody("kim", { hours: 5 }) })).status).toBe(409);
    expect((await call(permitPost, { as: "kim", body: permitBody("kim") })).status).toBe(403);
    const ok = await call(permitPost, { as: "j-alvarez", body: permitBody("kim") });
    expect(ok.data.permit).toMatchObject({ state: "active", issuedBy: "J. Alvarez" });
    expect((await call(permitPost, { as: "j-alvarez", body: permitBody("kim") })).status).toBe(409); // already has one
  });

  it("ends on time by itself", () => {
    record("kim", ...READY_FOR_POWER);
    const now = Date.now();
    issuePermit("kim", "power-up", 1, power.checklist, "J. Alvarez", now);
    expect(permitsOf("kim", now + HOUR - 1)[0].state).toBe("active");
    expect(permitsOf("kim", now + HOUR)[0].state).toBe("expired");
    expect(activePermits(now + HOUR)).toHaveLength(0);
  });

  it("any instructor can end it", async () => {
    record("kim", ...READY_FOR_POWER);
    const p = issuePermit("kim", "power-up", 1, power.checklist, "J. Alvarez");
    await call(permitDelete, { as: "r-okafor", method: "DELETE", params: { id: p.id } });
    expect(permitsOf("kim")[0]).toMatchObject({ state: "revoked", why: "Ended by R. Okafor" });
  });

  it("stops holding when the learner misses one of its skills, and doing better later doesn't bring it back", async () => {
    record("kim", ...READY_FOR_POWER);
    const now = Date.now() - 5000;
    issuePermit("kim", "power-up", 2, power.checklist, "J. Alvarez", now);
    const item = itemById("i-dead-1")!;
    const send = (choice: number) =>
      call(syncRoute, { as: "kim", body: { ops: [{ id: id(), at: new Date().toISOString(), page: item.page, version: 1, work: { kind: "item", item: item.id, choice } }] } });
    await send((item.answer + 1) % 4);
    expect(permitsOf("kim")[0]).toMatchObject({ state: "suspended", why: "Missed since: test for dead" });
    for (let i = 0; i < 4; i++) await send(item.answer);
    expect(permitsOf("kim")[0].state).toBe("suspended");
  });

  it("stops holding when the shop check behind it is taken back", async () => {
    record("kim", READY_FOR_POWER[0]);
    const check = id();
    await call(checkPost, { as: "j-alvarez", body: { id: check, learner: "kim", skill: "e-loop", passed: true, seen: "Wired clean" } });
    issuePermit("kim", "power-up", 2, power.checklist, "J. Alvarez");
    await call(checkUndo, { as: "j-alvarez", method: "DELETE", params: { id: check } });
    expect(permitsOf("kim")[0].state).toBe("suspended");
  });

  it("doesn't open the supervised topics in the tutor", async () => {
    record("kim", ...READY_FOR_POWER);
    issuePermit("kim", "power-up", 2, power.checklist, "J. Alvarez");
    const r = await call(askRoute, { as: "kim", body: { id: id(), question: "How do I turn the power back on for my board?" } });
    expect(JSON.stringify(r.data)).toContain('"kind":"supervised"');
  });

  it("gas isn't something a permit can cover", async () => {
    expect(JSON.stringify(PERMIT_TASKS)).not.toMatch(/gas/i);
    expect((await call(permitPost, { as: "j-alvarez", body: permitBody("kim", { task: "gas" }) })).status).toBe(400);
  });
});

describe("session planner", () => {
  const nameOf = (x: string) => x;
  const setup: Setup = { blocks: 3, instructors: 1, absent: [] };

  it("assign finds the best total, checked against every possibility", () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 60; t++) {
      const n = 1 + Math.floor(rnd() * 4);
      const m = 1 + Math.floor(rnd() * 4);
      const v = Array.from({ length: n }, () => Array.from({ length: m }, () => (rnd() < 0.25 ? 0 : rnd())));
      const best = (i: number, used: Set<number>): number =>
        i === n ? 0 : Math.max(best(i + 1, used), ...v[i].map((x, j) => (used.has(j) || x <= 0 ? 0 : x + best(i + 1, new Set([...used, j])))));
      const got = assign(v);
      expect(new Set(got.filter((j) => j >= 0)).size).toBe(got.filter((j) => j >= 0).length);
      expect(got.reduce((s, j, i) => s + (j >= 0 ? v[i][j] : 0), 0)).toBeCloseTo(best(0, new Set()), 9);
    }
  });

  it("keeps to seats, staffing and prerequisites for the seeded cohort, whatever the setup", () => {
    const group = cohort();
    for (const s of [setup, { blocks: 1, instructors: 2, absent: ["kim", "ben"] }, { blocks: 4, instructors: 3, absent: [] }]) {
      const plan = planSession(group, s);
      expect(checkPlan(plan, group, s, nameOf).problems).toEqual([]);
      expect(plan.blocks[0].length).toBeGreaterThan(0);
      expect(JSON.stringify(plan)).not.toMatch(s.absent.length ? /"(kim|ben)"/ : /never/);
      for (const b of plan.blocks) expect(b.filter((x) => stationFor(x.skill).staffed).length).toBeLessThanOrEqual(s.instructors);
    }
  });

  it("teaches a prerequisite first and what it opens after", () => {
    const now = Date.now();
    const done = (skill: SkillId): Attempt[] =>
      ITEMS.filter((i) => i.skill === skill).map((i, n) => ({ id: i.id, skill, kind: "item", ref: i.id, at: new Date(now - HOUR + n).toISOString(), correct: true, assisted: false, counts: true, detail: "" }));
    const est = estimateAll([...done("e-safe"), ...done("e-lockout"), ...done("e-names"), ...done("p-safe")], now);
    const group: Record<string, Estimates> = { a: est, b: est, c: est };
    const plan = planSession(group, { blocks: 8, instructors: 1, absent: [] });
    const order = plan.blocks.map((b) => b.find((s) => s.seats.some((x) => x.learner === "a"))?.skill);
    expect(order.indexOf("e-dead")).toBeGreaterThanOrEqual(0);
    expect(order.lastIndexOf("e-dead")).toBeLessThan(order.indexOf("e-loop"));
  });

  it("a miss doesn't close what a skill had already opened, same as in the learner app", () => {
    const now = Date.now();
    const a = (n: number, skill: SkillId, ref: string, correct = true): Attempt => ({ id: String(n), skill, kind: "item", ref, at: new Date(now - HOUR + n).toISOString(), correct, assisted: false, counts: true, detail: "" });
    const safe = ITEMS.filter((i) => i.skill === "e-safe").map((i, n) => a(n, "e-safe", i.id));
    const est = estimateAll([...safe, a(50, "e-safe", safe[0].ref, false)], now);
    expect(est["e-safe"].state).toBe("learning");
    expect(est["e-lockout"].state).toBe("new");
    const plan = { blocks: [[{ skill: "e-lockout" as SkillId, seats: [{ learner: "a", why: "" }] }]] };
    expect(checkPlan(plan, { a: est }, { blocks: 1, instructors: 1, absent: [] }, nameOf).problems).toEqual([]);
  });

  it("names the problem with an edited plan", () => {
    const group = cohort();
    const beginner = Object.keys(group).find((k) => group[k]["e-fault"].state === "locked")!;
    const check = (skill: SkillId, learners: string[], over: Partial<Setup> = {}) =>
      checkPlan({ blocks: [[{ skill, seats: learners.map((learner) => ({ learner, why: "" })) }]] }, group, { ...setup, blocks: 1, ...over }, nameOf).problems.join(" ");
    expect(check("e-fault", [beginner])).toMatch(/needs .+ before/);
    expect(check("e-safe", ["kim"], { absent: ["kim"] })).toContain("isn't there");
    expect(check("e-safe", ["kim", "kim"])).toContain("two places");
    expect(check("p-safe", Object.keys(group).slice(0, 7))).toContain("6 places");
  });

  it("publishes a checked plan, shows each learner their part, and won't overwrite a colleague's", async () => {
    const plan = planSession(cohort(), setup);
    const heldOn = new Date(Date.now() + 2 * DAY).toISOString().slice(0, 10);
    const body = { heldOn, replaces: null, setup, plan };
    const seat = plan.blocks[0][0].seats[0].learner;
    expect((await call(publish, { as: "kim", body })).status).toBe(403);
    const twice = structuredClone(plan);
    twice.blocks[0][0].seats.push(twice.blocks[0][0].seats[0]);
    expect((await call(publish, { as: "j-alvarez", body: { ...body, plan: twice } })).status).toBe(409);
    expect(nextSession()).toBeUndefined();
    const first = await call(publish, { as: "j-alvarez", body });
    expect(first.status).toBe(200);
    expect(mySession(seat)!.blocks[0].skill).toBe(plan.blocks[0][0].skill);
    expect((await call(publish, { as: "r-okafor", body })).data.error).toContain("J. Alvarez already published");
    expect((await call(publish, { as: "r-okafor", body: { ...body, replaces: first.data.session.id } })).status).toBe(200);
    expect(nextSession()!.by).toBe("R. Okafor");
    await call(cancel, { as: "j-alvarez", method: "DELETE", params: { id: nextSession()!.id } });
    expect(mySession(seat)).toBeNull();
    expect((await call(publish, { as: "j-alvarez", body: { ...body, heldOn: "2020-01-01" } })).status).toBe(409);
  });
});

describe("changing a page", () => {
  const text = (page: string, f: (body: string[]) => string[]) => f(pageById(page)!.body).join("\n\n");
  const draft = (as: string, page: string, f: (b: string[]) => string[], over = {}) =>
    call(draftPost, { as, body: { base: pageById(page)!.version, draft: null, title: pageById(page)!.title, text: text(page, f), ...over }, params: { id: page } });

  it("keeps the approved version live until the draft is approved, and shows what rests on it", async () => {
    await call(askRoute, { as: "kim", body: { id: id(), question: "Why does a sink need a trap?" } });
    const was = pageById("P1-2")!;
    await draft("j-alvarez", "P1-2", (b) => b.map((x) => x.replace("sewer gas into the building", "sewer gas into the room")));
    expect(approvedPages().find((p) => p.id === "P1-2")!.version).toBe(was.version);
    const { impact } = (await call(draftGet, { as: "j-alvarez", params: { id: "P1-2" } })).data;
    expect(impact.answers).toHaveLength(1);
    expect(impact.answers[0].after).toContain("into the room");
    const r = await call(decide, { as: "j-alvarez", body: { approve: true, version: 2, keep: [] }, params: { id: "P1-2" } });
    expect(r.status).toBe(200);
    expect(r.data.settled.answers).toBe(1);
    const q = questionsOf("kim").at(-1)!;
    expect(q.status).toBe("done");
    expect(q.correction).toMatchObject({ page: "P1-2", outcome: { kind: "answer" } });
  });

  it("sends a question back to the instructors when the pages no longer answer it", async () => {
    await call(askRoute, { as: "kim", body: { id: id(), question: "Why does a sink need a trap?" } });
    await call(pagePatch, { as: "j-alvarez", method: "PATCH", body: { status: "rejected" }, params: { id: "P1-2" } });
    const q = questionsOf("kim").at(-1)!;
    expect(q.correction!.page).toBe("P1-2");
    if (q.correction!.outcome.kind !== "answer") expect(q.status).toBe("open");
    await call(pagePatch, { as: "j-alvarez", method: "PATCH", body: { status: "approved" }, params: { id: "P1-2" } });
    expect(questionsOf("kim").at(-1)!.status).toBe("done");
  });

  it("stops counting results on questions the reviewer doesn't vouch for, keeps the rest, also for work still on a phone", async () => {
    record("kim", ["p-parts"]);
    const items = ITEMS.filter((i) => i.page === "P1-1");
    const [keep, drop] = items;
    await draft("j-alvarez", "P1-1", (b) => [...b, "Hand-tighten slip nuts first, then a quarter turn."]);
    await call(decide, { as: "j-alvarez", body: { approve: true, version: 2, keep: [keep.id] }, params: { id: "P1-1" } });
    const mine = attemptsOf("kim").filter((a) => a.page === "P1-1");
    expect(mine.find((a) => a.ref === keep.id)!.counts).toBe(true);
    expect(mine.find((a) => a.ref === drop.id)!.counts).toBe(false);
    expect(openPractice().items).toContain(keep.id);
    expect(openPractice().items).not.toContain(drop.id);
    const op = (item: string) => ({ id: id(), at: new Date().toISOString(), page: "P1-1", version: 1, work: { kind: "item", item, choice: 0 } });
    const r = await call(syncRoute, { as: "kim", body: { ops: [op(keep.id), op(drop.id)] } });
    expect(r.data.results.map((x: { status: string }) => x.status)).toEqual(["saved", "stale"]);
  });

  it("a page that states a safety rule can't lose a sentence, and needs a second instructor", async () => {
    const cut = await draft("j-alvarez", "E1-1", (b) => b.slice(1));
    expect(cut.status).toBe(409);
    expect(cut.data.error).toContain("supervised-only");
    const softer = await draft("j-alvarez", "E1-1", (b) => [b[0].replace("Beginners never work", "Beginners should avoid work"), ...b.slice(1)]);
    expect(softer.status).toBe(409);
    expect((await draft("j-alvarez", "E1-1", (b) => [...b, "The proving unit counts as live."])).status).toBe(200);
    const go = (as: string) => call(decide, { as, body: { approve: true, version: 2, keep: [] }, params: { id: "E1-1" } });
    expect((await go("j-alvarez")).data.error).toContain("another instructor");
    expect((await go("r-okafor")).status).toBe(200);
    expect((await call(pagePatch, { as: "r-okafor", method: "PATCH", body: { status: "rejected" }, params: { id: "E1-1" } })).status).toBe(409);
  });

  it("suspends permits that rest on the page", async () => {
    record("kim", ...READY_FOR_POWER);
    issuePermit("kim", "power-up", 2, power.checklist, "J. Alvarez");
    await draft("j-alvarez", "E2-3", (b) => [...b, "Tug every conductor before you close the box."]);
    expect((await impactOf("E2-3"))!.permits).toEqual([{ learner: "Kim Nguyen", name: "Power-up test" }]);
    await call(decide, { as: "j-alvarez", body: { approve: true, version: 2, keep: ["loop", "label"] }, params: { id: "E2-3" } });
    expect(permitsOf("kim")[0]).toMatchObject({ state: "suspended", why: "Page E2-3 changed" });
  });

  it("approving an approved page again doesn't replace who approved it", async () => {
    await call(pagePatch, { as: "j-alvarez", method: "PATCH", body: { status: "approved" }, params: { id: "E2-6" } });
    await call(pagePatch, { as: "r-okafor", method: "PATCH", body: { status: "approved" }, params: { id: "E2-6" } });
    expect(pageById("E2-6")!.reviewedBy).toBe("J. Alvarez");
  });

  it("two people can't overwrite each other", async () => {
    expect((await draft("j-alvarez", "P1-2", (b) => [...b, "Clean the trap every term."])).status).toBe(200);
    const second = await draft("r-okafor", "P1-2", (b) => [...b, "Something else entirely here."]);
    expect(second.data.error).toContain("J. Alvarez saved a draft");
    expect((await call(decide, { as: "r-okafor", body: { approve: true, version: 1, keep: [] }, params: { id: "P1-2" } })).status).toBe(409);
    expect((await draft("r-okafor", "P1-2", (b) => [...b, "Another one."], { base: 9 })).status).toBe(409);
    expect((await call(decide, { as: "r-okafor", body: { approve: false, version: 2 }, params: { id: "P1-2" } })).status).toBe(200);
    expect((await draft("r-okafor", "P1-2", (b) => [...b, "Another one goes here."])).status).toBe(200);
  });

  it("learners never see a draft", async () => {
    await draft("j-alvarez", "P1-2", (b) => [...b, "Secret draft sentence."]);
    expect((await call(draftGet, { as: "kim", params: { id: "P1-2" } })).status).toBe(403);
    expect(JSON.stringify(approvedPages())).not.toContain("Secret draft");
  });

  it("wordDiff rebuilds both sides", () => {
    const a = "The trap seal stops sewer gas in the drain.";
    const b = "The water seal stops all sewer gas in a drain.";
    const d = wordDiff(a, b);
    const side = (k: string) => d.filter((p) => p.kind === "same" || p.kind === k).map((p) => p.text).join("");
    expect(side("removed")).toBe(a);
    expect(side("added")).toBe(b);
    expect(loosened({ body: ["Never do it. Fine."] }, { body: ["Fine."] })).toEqual(["Never do it."]);
  });
});

describe("demo reset", () => {
  it("is for instructors, on the demo only", async () => {
    expect((await call(reset, { as: "kim", method: "POST" })).status).toBe(403);
    run("DELETE FROM attempts");
    expect((await call(reset, { as: "j-alvarez", method: "POST" })).status).toBe(200);
    expect(Number(get("SELECT COUNT(*) AS n FROM attempts")!.n)).toBeGreaterThan(0);
    vi.stubEnv("SHOPREADY_CODES", "j-alvarez:secret-code");
    expect((await call(reset, { as: "j-alvarez", method: "POST" })).status).toBe(403);
    vi.unstubAllEnvs();
  });
});
