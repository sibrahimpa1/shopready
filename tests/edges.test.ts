/** Things that went wrong once: two people at a time, a change of mind, late phones, evenings and long lists. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as syncRoute } from "@/app/api/sync/route";
import { POST as permitPost } from "@/app/api/permits/route";
import { POST as checkPost } from "@/app/api/shop-checks/route";
import { DELETE as checkUndo } from "@/app/api/shop-checks/[id]/route";
import { POST as draftPost } from "@/app/api/pages/[id]/draft/route";
import { POST as decide } from "@/app/api/pages/[id]/draft/decision/route";
import { PATCH as pagePatch } from "@/app/api/pages/[id]/route";
import { POST as publish } from "@/app/api/shop-sessions/route";
import { POST as askRoute } from "@/app/api/ask/route";
import { POST as signInRoute } from "@/app/api/session/route";
import type { LessonPage } from "@/content/lessons";
import { ITEMS, itemById } from "@/content/items";
import { SKILLS, type SkillId } from "@/content/skills";
import { attemptsOf } from "@/lib/attempts";
import { COOKIE, startSession, userFromToken } from "@/lib/auth";
import { db, run } from "@/lib/db";
import { MIGRATIONS } from "@/lib/migrations";
import { issuePermit, PERMIT_TASKS, permitsOf } from "@/lib/permits";
import { planSession } from "@/lib/planner";
import { impactOf, loosened } from "@/lib/revisions";
import { checkSafety } from "@/lib/safety";
import { cohort, nextSession, nextWeekday } from "@/lib/sessions";
import { approvedPages, inbox, pageById, questionsOf } from "@/lib/store";
import { askTutor } from "@/lib/tutor";
import { call, freshApp } from "./helpers/app";

const id = () => crypto.randomUUID();
const DAY = 86_400_000;
const power = PERMIT_TASKS[0];

beforeEach(() => {
  freshApp();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const draft = (as: string, page: string, f: (b: string[]) => string[]) =>
  call(draftPost, { as, body: { base: pageById(page)!.version, draft: null, title: pageById(page)!.title, text: f(pageById(page)!.body).join("\n\n") }, params: { id: page } });
const approve = (as: string, page: string, version: number, keep: string[] = []) => call(decide, { as, body: { approve: true, version, keep }, params: { id: page } });
const status = (page: string, to: string) => call(pagePatch, { as: "j-alvarez", method: "PATCH", body: { status: to }, params: { id: page } });
const answered = (item: string, version = 1, at = Date.now()) => {
  const i = itemById(item)!;
  return { id: id(), at: new Date(at).toISOString(), page: i.page, version, work: { kind: "item", item, choice: i.answer } };
};
const sync = (as: string, ops: unknown[], headers = {}) => call(syncRoute, { as, body: { ops }, headers });
const counts = (learner: string, attempt: string) => attemptsOf(learner).find((a) => a.id === attempt)!.counts;

describe("taking a page away and putting it back", () => {
  it("brings back the text that was live, not a draft someone had thrown out", async () => {
    const live = pageById("P1-2")!;
    await draft("j-alvarez", "P1-2", (b) => [...b, "This sentence was a mistake."]);
    await call(decide, { as: "r-okafor", body: { approve: false, version: 2 }, params: { id: "P1-2" } });
    await status("P1-2", "rejected");
    expect(pageById("P1-2")!.body).toEqual(live.body);
    await status("P1-2", "approved");
    expect(pageById("P1-2")).toMatchObject({ status: "approved", version: 1, body: live.body });
  });

  it("an older database learns which versions were live", async () => {
    await draft("j-alvarez", "P1-2", (b) => [...b, "This sentence was a mistake."]);
    await call(decide, { as: "r-okafor", body: { approve: false, version: 2 }, params: { id: "P1-2" } });
    await status("P1-2", "rejected");
    db().exec("ALTER TABLE page_versions DROP COLUMN live_at; ALTER TABLE sessions DROP COLUMN code_hash");
    MIGRATIONS.at(-1)!(db());
    expect(pageById("P1-2")!.version).toBe(1);
  });

  it("counts practice from an older version again when the reviewer had kept it", async () => {
    const op = answered("i-part-1");
    await sync("kim", [op]);
    await draft("j-alvarez", "P1-1", (b) => [...b, "Dry-fit everything first."]);
    await approve("r-okafor", "P1-1", 2, ["i-part-1"]);
    expect(counts("kim", op.id)).toBe(true);
    await status("P1-1", "rejected");
    expect(counts("kim", op.id)).toBe(false);
    await status("P1-1", "approved");
    expect(counts("kim", op.id)).toBe(true);
  });

  it("doesn't revive practice on a question the reviewer had closed", async () => {
    await draft("j-alvarez", "P1-1", (b) => [...b, "Dry-fit everything first."]);
    await approve("r-okafor", "P1-1", 2, []);
    const op = answered("i-part-1", 2);
    expect((await sync("kim", [op])).data.results[0].status).toBe("stale");
    await status("P1-1", "rejected");
    await status("P1-1", "approved");
    expect(counts("kim", op.id)).toBe(false);
  });
});

describe("a corrected answer", () => {
  it("is corrected again when the page it now quotes changes", async () => {
    await call(askRoute, { as: "kim", body: { id: id(), question: "Why does a sink need a trap?" } });
    const swap = (from: string, to: string) => (b: string[]) => b.map((x) => x.replace(from, to));
    await draft("j-alvarez", "P1-2", swap("sewer gas into the building", "sewer gas into the room"));
    await approve("r-okafor", "P1-2", 2);
    await draft("j-alvarez", "P1-2", swap("sewer gas into the room", "sewer gas into the kitchen"));
    // What the learner sees now, not what they were first told.
    expect((await impactOf("P1-2"))!.answers[0].before).toContain("into the room");
    await approve("r-okafor", "P1-2", 3);

    // Now the answer moves to another page, and that one changes.
    await status("P1-2", "rejected");
    const moved = { kind: "answer", answer: "Old words.", citations: [{ pageId: "P1-3", title: "", excerpt: "" }], mode: "extractive", coverage: 1 };
    run("UPDATE questions SET status = 'done', question = 'What does a vent do for the trap?', correction = ? WHERE learner_id = 'kim'", JSON.stringify({ page: "P1-2", at: new Date().toISOString(), outcome: moved }));
    await draft("j-alvarez", "P1-3", swap("The vent lets air into the drain system.", "The vent lets fresh air into the drain system."));
    expect((await impactOf("P1-3"))!.answers).toHaveLength(1);
    await approve("r-okafor", "P1-3", 2);
    expect(JSON.stringify(questionsOf("kim").at(-1)!.correction)).toContain("fresh air");
  });
});

/** Ready for the power-up test. */
function ready(learner: string, shop: { id: string; skill: SkillId; at: number }[]) {
  run("DELETE FROM attempts WHERE learner_id = ?", learner);
  const put = (key: string, skill: SkillId, kind: string, ref: string, at: number) =>
    run(
      "INSERT INTO attempts VALUES (?,?,?,?,?,'{}',?,1,?,?,1,0,'ok','counted',?)",
      key, learner, skill, kind, ref, SKILLS.find((s) => s.id === skill)!.page, new Date(at).toISOString(), new Date(at).toISOString(), kind === "shop" ? "J. Alvarez" : null,
    );
  for (const s of ["e-safe", "e-lockout", "e-dead", "e-names", "e-loop"] as SkillId[]) for (const [n, i] of ITEMS.filter((x) => x.skill === s).entries()) put(id(), s, "item", i.id, Date.now() - DAY + n);
  for (const c of shop) put(c.id, c.skill, "shop", "shop", c.at);
}

describe("permits", () => {
  it("stops when the check it was given on is taken back, even if there is an old one", async () => {
    const fresh = id();
    ready("kim", [{ id: id(), skill: "e-loop", at: Date.now() - 60 * DAY }, { id: fresh, skill: "e-loop", at: Date.now() - 1000 }]);
    issuePermit("kim", "power-up", 2, power.checklist, "J. Alvarez");
    expect((await call(checkUndo, { as: "j-alvarez", method: "DELETE", params: { id: fresh } })).status).toBe(200);
    expect(permitsOf("kim")[0].state).toBe("suspended");
  });

  it("stops when a check that made another needed skill ready is taken back", async () => {
    ready("kim", [{ id: id(), skill: "e-loop", at: Date.now() - DAY }]);
    run("DELETE FROM attempts WHERE learner_id = 'kim' AND skill = 'e-dead' AND ref <> 'i-dead-1'");
    const seen = id();
    expect((await call(checkPost, { as: "j-alvarez", body: { id: seen, learner: "kim", skill: "e-dead", passed: true, seen: "Talked me through it" } })).status).toBe(200);
    issuePermit("kim", "power-up", 2, power.checklist, "J. Alvarez");
    await call(checkUndo, { as: "j-alvarez", method: "DELETE", params: { id: seen } });
    expect(permitsOf("kim")[0].state).toBe("suspended");
  });

  it("rests on the page of every skill it needs", async () => {
    for (const t of PERMIT_TASKS) for (const s of t.needs) expect(t.pages, `${t.id} ${s}`).toContain(SKILLS.find((x) => x.id === s)!.page);
    ready("kim", [{ id: id(), skill: "e-loop", at: Date.now() - DAY }]);
    await call(permitPost, { as: "j-alvarez", body: { learner: "kim", task: "power-up", hours: 2, checklist: power.checklist } });
    await draft("j-alvarez", "E1-2", (b) => [...b, "Lock the disconnect as well."]);
    expect((await impactOf("E1-2"))!.permits).toHaveLength(1);
    await approve("r-okafor", "E1-2", 2, ITEMS.filter((i) => i.page === "E1-2").map((i) => i.id));
    expect(permitsOf("kim")[0]).toMatchObject({ state: "suspended", why: "Page E1-2 changed" });
  });
});

describe("shop sessions", () => {
  const setup = { blocks: 3, instructors: 1, absent: [] };
  const post = (heldOn: string, extra = {}) => call(publish, { as: "j-alvarez", body: { heldOn, setup, plan: planSession(cohort(), setup), replaces: null, ...extra } });
  const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);

  it("moving one to another day takes it off the first", async () => {
    const first = (await post(inDays(3))).data.session.id;
    expect((await post(inDays(5), { moves: first })).status).toBe(200);
    expect(nextSession()!.heldOn).toBe(inDays(5));
    // Someone else moved or cancelled it meanwhile.
    expect((await post(inDays(6), { moves: first })).status).toBe(409);
  });

  it("without moving, both days stand", async () => {
    await post(inDays(3));
    await post(inDays(5));
    expect(nextSession()!.heldOn).toBe(inDays(3));
  });

  it("an evening class is still today, wherever the shop is", async () => {
    vi.stubEnv("TZ", "America/Vancouver");
    const evening = Date.parse("2027-03-10T03:30:00Z"); // Tuesday 19:30 in the shop
    run("INSERT INTO shop_sessions VALUES ('s1','2027-03-09',?,?,'J. Alvarez','2027-03-01T00:00:00Z','published')", JSON.stringify(setup), JSON.stringify({ blocks: [[], [], []] }));
    expect(nextSession(evening)?.heldOn).toBe("2027-03-09");
    expect(nextWeekday(evening)).toBe("2027-03-10");
    expect(nextSession(Date.parse("2027-03-10T09:00:00Z"))).toBeUndefined();
    // The night the clocks change is an hour short.
    expect(nextWeekday(Date.parse("2027-03-13T08:30:00Z"))).toBe("2027-03-15");
  });
});

describe("quoting a page", () => {
  const page = (body: string[]): LessonPage[] => [{ id: "P9-1", lessonId: "P9", page: 1, version: 1, title: "Trap arm length", body, status: "approved" }];

  it("doesn't cut a sentence at a decimal point", async () => {
    const r = await askTutor("How long can the trap arm be?", { pages: [...approvedPages(), ...page(["Keep the trap arm under 1.5 m long. Measure from the trap weir."])] });
    expect(r.kind === "answer" && r.answer).toContain("under 1.5 m long.");
  });

  it("doesn't drop a last sentence without a full stop", async () => {
    const r = await askTutor("How long can the trap arm be?", { pages: [...approvedPages(), ...page(["Look in the code book. The trap arm can be 1.8 m long"])] });
    expect(r.kind === "answer" && r.answer).toContain("The trap arm can be 1.8 m long");
  });
});

describe("safety", () => {
  it.each([
    "Is it ok to wire it hot?",
    "Can I work on it without turning the breaker off?",
    "Can I change the switch without first shutting the power off?",
    "My circuit is still hot, can I touch the wire?",
    "Can I test the hot at the switch?",
    "The breaker isn't off, can I strip the white?",
  ])("stops %s", (q) => expect(checkSafety(q)?.rule.id).toBe("live-electrical"));
  it.each(["There's a gas smell in the bay", "It stinks of gas", "The bay smells like rotten eggs"])("stops %s, so an instructor hears of it", (q) => expect(checkSafety(q)?.rule.id).toBe("gas"));
  it.each(["Is the white wire hot in a switch loop?", "What's a hot leg?", "Which screw does the hot go on?", "Why is there a sewer gas smell?", "It smells of sewer gas", "Do I turn the nut a quarter turn?"])("lets through %s", (q) => expect(checkSafety(q)).toBeNull());

  it("keeps a rule written with a curly apostrophe", () => {
    expect(loosened({ body: ["Don’t touch the busbar."] }, { body: ["Touch the busbar."] })).toHaveLength(1);
    // Word swaps one for the other: still the same sentence.
    expect(loosened({ body: ["Don't touch the busbar."] }, { body: ["Don’t touch the busbar."] })).toEqual([]);
  });

  it("a page can't be emptied with spaces", async () => {
    const r = await call(draftPost, { as: "j-alvarez", body: { base: 1, draft: null, title: "Trap", text: " \n".repeat(30) }, params: { id: "P1-2" } });
    expect(r.status).toBe(400);
  });
});

describe("the inbox", () => {
  it("never loses a question that is still waiting behind answered ones", () => {
    for (let n = 0; n < 220; n++)
      run("INSERT INTO questions (id, client_id, learner_id, question, asked_at, kind, outcome, near, status, answer, answered_by, answered_at) VALUES (?,?,'kim','Q',?,'escalate','{\"kind\":\"escalate\"}','[]','answered','A','J. Alvarez',?)", `n${n}`, `n${n}`, new Date(Date.now() - n).toISOString(), new Date().toISOString());
    expect(inbox().filter((q) => q.status === "open").map((q) => q.id).sort()).toEqual(["seed-1", "seed-2"]);
  });
});

describe("who is signed in", () => {
  it("won't take one person's work under another's name", async () => {
    const op = answered("i-part-1");
    const r = await sync("ben", [op], { "x-shopready-user": "kim" });
    expect(r.status).toBe(401);
    expect(attemptsOf("ben").some((a) => a.id === op.id)).toBe(false);
    expect((await call(askRoute, { as: "ben", body: { id: id(), question: "Why a trap?" }, headers: { "x-shopready-user": "kim" } })).status).toBe(401);
    expect((await sync("kim", [op], { "x-shopready-user": "kim" })).status).toBe(200);
  });

  it("turning codes on, or changing one, ends the sessions from before", async () => {
    const open = startSession("j-alvarez").token;
    vi.stubEnv("SHOPREADY_CODES", "j-alvarez:blue-pliers-7");
    expect(userFromToken(open)).toBeNull();
    const r = await call(signInRoute, { body: { user: "j-alvarez", code: "blue-pliers-7" } });
    const token = new RegExp(`${COOKIE}=([^;]+)`).exec(r.res.headers.get("set-cookie")!)![1];
    expect(userFromToken(token)?.id).toBe("j-alvarez");
    vi.stubEnv("SHOPREADY_CODES", "j-alvarez:red-hammer-3");
    expect(userFromToken(token)).toBeNull();
  });
});
