/** What stands in for the server in the static demo. The safety rules are tried through it, the way the demo's own pages do. */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { matcher, standIn, type Session } from "../demo/api";
import * as shim from "../demo/shims/crypto";
import { PERMIT_TASKS } from "@/lib/permits";
import { pageById } from "@/lib/store";
import { freshApp } from "./helpers/app";

// Not an import: the demo run swaps those for the stand-in.
const node = process.getBuiltinModule("node:crypto");
const routes = Object.fromEntries(globSync("src/app/api/**/route.ts").map((f) => [`../${f}`, () => import(path.resolve(f))]));

/** One browser tab. */
function tab() {
  let token: string | null = null;
  const session: Session = { read: () => token, write: (t) => void (token = t) };
  const api = standIn(routes, session, "https://demo.test");
  return {
    token: () => token,
    async call(url: string, body?: unknown, method = body === undefined ? "GET" : "POST") {
      const res = await api(url, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
      return { status: res.status, data: await res.json().catch(() => null) };
    },
    as(user: string) {
      return this.call("/api/session", { user });
    },
  };
}

beforeEach(() => {
  freshApp();
});

describe("the demo's stand-in for the server", () => {
  it("signs in and out through the app's own route, per tab", async () => {
    const [a, b] = [tab(), tab()];
    expect((await a.call("/api/questions")).status).toBe(401);
    expect((await a.as("kim")).data).toMatchObject({ home: "/learn" });
    await b.as("j-alvarez");
    expect((await a.call("/api/pages")).status).toBe(403);
    expect((await b.call("/api/pages")).status).toBe(200);
    await a.call("/api/session", undefined, "DELETE");
    expect(a.token()).toBe("");
    expect((await a.call("/api/questions")).status).toBe(401);
    expect((await b.call("/api/questions")).status).toBe(200);
  });

  it("finds the same routes the server does", async () => {
    const match = matcher(Object.keys(routes), /\/route\.ts$/);
    expect(match("/api/pages/E1-1/draft/decision")).toMatchObject({ file: "../src/app/api/pages/[id]/draft/decision/route.ts", params: { id: "E1-1" } });
    expect(match("/api/pages/E1-1")).toMatchObject({ params: { id: "E1-1" } });
    expect(match("/api/pages/E1-1/nope")).toBeNull();
    const t = tab();
    await t.as("j-alvarez");
    expect((await t.call("/api/nope")).status).toBe(404);
    expect((await t.call("/api/reset", undefined, "GET")).status).toBe(405);
  });

  it("what a learner does is there for the instructor, and the answer comes back", async () => {
    const [kim, teacher] = [tab(), tab()];
    await kim.as("kim");
    await teacher.as("j-alvarez");
    await kim.call("/api/ask", { id: node.randomUUID(), question: "How do I wire a three-way switch?" });
    const q = (await teacher.call("/api/questions")).data.questions.find((x: { question: string }) => x.question.includes("three-way"));
    expect(q).toMatchObject({ kind: "escalate", status: "open" });
    await teacher.call(`/api/questions/${q.id}`, { answer: "Not in this course yet." });
    expect((await kim.call("/api/questions")).data.questions.find((x: { id: string }) => x.id === q.id)).toMatchObject({ answer: "Not in this course yet." });
  });
});

describe("safety rules in the demo", () => {
  it("supervised-only topics stop before any search", async () => {
    const t = tab();
    await t.as("kim");
    for (const question of ["Can I test a live circuit on my own?", "How do I connect a gas line?", "How do I solder this joint with a torch?"]) {
      const { data } = await t.call("/api/ask", { id: node.randomUUID(), question });
      expect(data.question.kind, question).toBe("supervised");
    }
  });

  it("no permit covers gas, and none is given before its requirements are met", async () => {
    const t = tab();
    await t.as("j-alvarez");
    expect((await t.call("/api/permits", { learner: "kim", task: "gas", hours: 1, checklist: [] })).status).toBe(400);
    for (const task of PERMIT_TASKS) {
      expect((await t.call("/api/permits", { learner: "luca", task: task.id, hours: 1, checklist: task.checklist })).status).toBe(409);
    }
    const learner = tab();
    await learner.as("kim");
    expect((await learner.call("/api/permits", { learner: "kim", task: "power-up", hours: 1, checklist: PERMIT_TASKS[0].checklist })).status).toBe(403);
  });

  it("a page that states a rule can't be withdrawn or loosened, and needs a second instructor", async () => {
    const [first, second] = [tab(), tab()];
    await first.as("j-alvarez");
    await second.as("r-okafor");
    const page = pageById("E1-1")!;
    expect((await first.call("/api/pages/E1-1", { status: "rejected" }, "PATCH")).status).toBe(409);

    const draft = (text: string) => first.call("/api/pages/E1-1/draft", { base: page.version, draft: null, title: page.title, text });
    expect((await draft("Work however you like once you have done this a few times.")).status).toBe(409);
    expect(pageById("E1-1")!.body).toEqual(page.body);

    const added = await draft(`${page.body.join("\n\n")}\n\nIf you are unsure, stop and ask.`);
    const decide = { approve: true, version: added.data.draft.version, keep: [] };
    expect((await first.call("/api/pages/E1-1/draft/decision", decide)).status).toBe(409);
    expect((await second.call("/api/pages/E1-1/draft/decision", decide)).status).toBe(200);
    expect(pageById("E1-1")!.reviewedBy).toBe("R. Okafor");
  });
});

describe("the demo's crypto", () => {
  it("hashes like Node", () => {
    for (const s of ["", "abc", "é—✓", "x".repeat(55), "x".repeat(56), "x".repeat(64), "y".repeat(1000)])
      expect(shim.createHash("sha256").update(s).digest().toString("hex")).toBe(node.createHash("sha256").update(s).digest("hex"));
    expect(shim.randomBytes(32).toString("base64url")).toMatch(/^[\w-]{43}$/);
    expect(shim.timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(shim.timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
  });
});

it("the demo's page says what the app's layout says", async () => {
  const html = readFileSync("demo/index.html", "utf8");
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(html).toContain(`<title>${/default: "([^"]+)"/.exec(layout)![1]}</title>`);
  expect(html).toContain(`content="${/description: "([^"]+)"/.exec(layout)![1]}"`);
  expect(html).toContain(`<body class="${/<body className="([^"]+)"/.exec(layout)![1]}">`);
  // Nothing inline and nothing from elsewhere.
  expect(html).toMatch(/default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';/);
});
