import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as askRoute } from "@/app/api/ask/route";
import { db, get, run, tx } from "@/lib/db";
import { addPendingPages, answerQuestion, approvedPages, inbox, pageById, questionsOf, resetStore, setPageStatus } from "@/lib/store";
import { call, freshApp } from "./helpers/app";

let dir = "";
beforeEach(() => {
  dir = freshApp();
});

describe("store", () => {
  it("asking twice with one id stores and escalates once", async () => {
    const body = { question: "How do I wire a three-way switch?", id: crypto.randomUUID() };
    const [a, b] = await Promise.all([call(askRoute, { as: "kim", body }), call(askRoute, { as: "kim", body })]);
    expect(a.data.question.id).toBe(b.data.question.id);
    expect(questionsOf("kim")).toHaveLength(1);
    const reused = await call(askRoute, { as: "kim", body: { ...body, question: "Something else" } });
    expect(reused.data.question.question).toBe(body.question);
  });

  it("brings the instructor's answer back to the learner", async () => {
    await call(askRoute, { as: "kim", body: { question: "How do I wire a three-way switch?", id: crypto.randomUUID() } });
    const q = inbox().find((x) => x.learnerId === "kim")!;
    answerQuestion(q.id, "We do those in week six.", "J. Alvarez");
    expect(questionsOf("kim")[0]).toMatchObject({ status: "answered", answer: "We do those in week six.", answeredBy: "J. Alvarez" });
  });

  it("keeps the first of two instructor answers", () => {
    answerQuestion("seed-1", "Use 14 gauge.", "J. Alvarez");
    expect(() => answerQuestion("seed-1", "Either is fine.", "R. Okafor")).toThrow(/J. Alvarez already answered/);
  });

  it("won't withdraw a page that a supervised-only rule cites", () => {
    expect(() => setPageStatus("E1-1", "rejected", "J. Alvarez")).toThrow(/supervised-only rule/);
    expect(pageById("E1-1")!.status).toBe("approved");
    expect(setPageStatus("P1-2", "rejected", "J. Alvarez")!.status).toBe("rejected");
    expect(approvedPages().some((p) => p.id === "P1-2")).toBe(false);
  });

  it("rolls back a change that fails halfway", () => {
    expect(() =>
      tx(() => {
        run("UPDATE users SET name = 'x'");
        throw new Error("power cut");
      }),
    ).toThrow("power cut");
    expect(get("SELECT COUNT(*) AS n FROM users WHERE name = 'x'")!.n).toBe(0);
  });

  // The demo keeps its database in the page, not in a file; e2e/demo.mts does this with two tabs.
  it.skipIf(process.env.SHOPREADY_TEST_ENGINE === "demo")("two processes writing at once lose nothing", async () => {
    db();
    const script = `
      const { DatabaseSync } = require("node:sqlite");
      const db = new DatabaseSync(process.argv[1]);
      db.exec("PRAGMA busy_timeout = 5000");
      for (let i = 0; i < 200; i++) {
        db.exec("BEGIN IMMEDIATE");
        const n = db.prepare("SELECT COUNT(*) AS n FROM events").get().n;
        db.prepare("INSERT INTO events (at, actor, type, detail) VALUES ('t', 'p', 'count', ?)").run(String(n));
        db.exec("COMMIT");
      }`;
    const go = () => promisify(execFile)(process.execPath, ["-e", script, `${dir}/shopready.db`]);
    await Promise.all([go(), go()]);
    expect(get("SELECT COUNT(*) AS n, COUNT(DISTINCT detail) AS d FROM events WHERE type = 'count'")).toMatchObject({ n: 400, d: 400 });
  });

  it("resets to the demo data", () => {
    addPendingPages("E1", "Extra", ["Something new for the shop."], "test");
    resetStore();
    expect(pageById("E1-5")).toBeUndefined();
    expect(inbox()).toHaveLength(2);
  });
});
