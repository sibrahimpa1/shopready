import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as askRoute } from "@/app/api/ask/route";
import { POST as photoRoute } from "@/app/api/activity/board/photo/route";
import { GET as healthRoute } from "@/app/api/health/route";
import { PATCH as pagePatch } from "@/app/api/pages/[id]/route";
import { GET as pagesGet, POST as pagesPost } from "@/app/api/pages/route";
import { POST as answerRoute } from "@/app/api/questions/[id]/route";
import { GET as photoGet } from "@/app/api/questions/[id]/photo/route";
import { GET as questionsGet } from "@/app/api/questions/route";
import { DELETE as signOutRoute, POST as signInRoute } from "@/app/api/session/route";
import { readBody, route } from "@/lib/api";
import { COOKIE, startSession, userFromToken } from "@/lib/auth";
import { all } from "@/lib/db";
import { sniffImage } from "@/lib/images";
import { call, freshApp } from "./helpers/app";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const id = () => crypto.randomUUID();
const photoForm = (bytes: Uint8Array<ArrayBuffer>, type = "image/png") => {
  const f = new FormData();
  f.set("photo", new File([bytes], "board.png", { type }));
  return f;
};

beforeEach(() => {
  freshApp();
});

describe("who may do what", () => {
  it("every API route is behind the shared guard, sign-in and health aside", () => {
    const open = new Set(["session", "status", "health"]);
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? walk(path.join(dir, f)) : [path.join(dir, f)]));
    const files = walk("src/app/api").filter((f) => !open.has(f.split(path.sep)[3]));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/export (?:const|async function|function) (GET|POST|PATCH|PUT|DELETE)\b(.*)/g))
        expect(m[2], `${f} ${m[1]}`).toMatch(/^ = route(<.*>)?\(/);
    }
  });

  it("turns away people who aren't signed in", async () => {
    expect((await call(questionsGet)).status).toBe(401);
    expect((await call(askRoute, { body: { question: "Why a trap?", id: id() } })).status).toBe(401);
    expect((await call(pagePatch, { method: "PATCH", body: { status: "approved" }, params: { id: "E2-6" } })).status).toBe(401);
  });

  it("a learner can't approve, add or read drafts, or answer questions", async () => {
    expect((await call(pagePatch, { as: "kim", method: "PATCH", body: { status: "approved" }, params: { id: "E2-6" } })).status).toBe(403);
    expect((await call(pagesPost, { as: "kim", body: { lessonId: "E2", title: "Mine", text: "x".repeat(40) } })).status).toBe(403);
    expect((await call(pagesGet, { as: "kim" })).status).toBe(403);
    expect((await call(answerRoute, { as: "kim", body: { answer: "yes" }, params: { id: "seed-1" } })).status).toBe(403);
  });

  it("a learner sees only their own questions, under their own name", async () => {
    await call(askRoute, { as: "kim", body: { question: "How do I wire a three-way switch?", id: id(), learner: "Someone else" } });
    const mine = (await call(questionsGet, { as: "kim" })).data.questions;
    expect(mine).toHaveLength(1);
    expect(mine[0].learner).toBe("Kim Nguyen");
    expect((await call(questionsGet, { as: "ben" })).data.questions).toHaveLength(0);
  });

  it("records who approved from the session, not from the request", async () => {
    const r = await call(pagePatch, { as: "r-okafor", method: "PATCH", body: { status: "approved", reviewer: "J. Alvarez" }, params: { id: "E2-6" } });
    expect(r.data.page.reviewedBy).toBe("R. Okafor");
  });

  it("keeps a photo between the learner and the instructors", async () => {
    const sent = await call(photoRoute, { as: "kim", form: photoForm(PNG) });
    const params = { id: sent.data.question.id };
    const seen = await call(photoGet, { as: "j-alvarez", params });
    expect(seen.status).toBe(200);
    expect(new Uint8Array(await seen.res.arrayBuffer())).toEqual(PNG);
    expect(seen.res.headers.get("content-security-policy")).toContain("sandbox");
    expect((await call(photoGet, { as: "kim", params })).status).toBe(200);
    expect((await call(photoGet, { as: "ben", params })).status).toBe(404);
  });
});

describe("sessions", () => {
  it("stores only a hash, expires, and ends on sign-out", async () => {
    const { token } = startSession("kim");
    expect(JSON.stringify(all("SELECT * FROM sessions"))).not.toContain(token);
    expect(userFromToken(token)?.id).toBe("kim");
    expect(userFromToken(token, Date.now() + 13 * 3_600_000)).toBeNull();
    await signOutRoute(new Request("http://shop.test/api/session", { method: "DELETE", headers: { cookie: `${COOKIE}=${token}` } }));
    expect(userFromToken(token)).toBeNull();
  });

  it("sets an HttpOnly cookie, Secure behind https", async () => {
    const r = await call(signInRoute, { body: { user: "kim" }, headers: { "x-forwarded-proto": "https" } });
    expect(r.res.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Lax;.*; Secure/);
  });

  it("asks for the right code once codes are set, and stops guessing", async () => {
    process.env.SHOPREADY_CODES = "kim:blue-pliers-7,ben:red-hammer-3";
    expect((await call(signInRoute, { body: { user: "kim" } })).status).toBe(401);
    expect((await call(signInRoute, { body: { user: "kim", code: "red-hammer-3" } })).status).toBe(401);
    expect((await call(signInRoute, { body: { user: "nobody", code: "x" } })).status).toBe(401);
    expect((await call(signInRoute, { body: { user: "kim", code: "blue-pliers-7" } })).status).toBe(200);
    for (let i = 0; i < 8; i++) await call(signInRoute, { body: { user: "ben", code: `guess-${i}` } });
    expect((await call(signInRoute, { body: { user: "ben", code: "red-hammer-3" } })).status).toBe(429);
  });

  it("refuses to start with codes that are too short", async () => {
    process.env.SHOPREADY_CODES = "kim:1234";
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await call(signInRoute, { body: { user: "kim", code: "1234" } })).status).toBe(500);
  });
});

describe("requests", () => {
  const body = { question: "Why does a sink need a trap?", id: "6f1c9c1e-3f61-4a4c-9d0a-0d9a2c1f0001" };

  it("refuses writes started by another site", async () => {
    expect((await call(askRoute, { as: "kim", body, headers: { origin: "https://evil.test" } })).status).toBe(403);
    expect((await call(askRoute, { as: "kim", body, headers: { "sec-fetch-site": "cross-site" } })).status).toBe(403);
    expect((await call(askRoute, { as: "kim", body, headers: { origin: "http://shop.test", "sec-fetch-site": "same-origin" } })).status).toBe(200);
  });

  it("refuses form posts, broken JSON and oversized bodies", async () => {
    expect((await call(askRoute, { as: "kim", body: JSON.stringify(body), headers: { "content-type": "text/plain" } })).status).toBe(415);
    expect((await call(askRoute, { as: "kim", body: "{nope" })).status).toBe(400);
    expect((await call(askRoute, { as: "kim", body: { ...body, pad: "x".repeat(40_000) } })).status).toBe(413);
  });

  it("stops reading at the limit when no length is given", async () => {
    let sent = 0;
    const endless = new ReadableStream({
      pull(c) {
        sent++;
        c.enqueue(new Uint8Array(1000));
      },
    });
    const req = new Request("http://shop.test", { method: "POST", body: endless, duplex: "half" } as RequestInit);
    await expect(readBody(req, 5000)).rejects.toMatchObject({ status: 413 });
    expect(sent).toBeLessThan(10);
  });

  it("limits how fast one person can ask", async () => {
    const codes = [];
    for (let i = 0; i < 22; i++) codes.push((await call(askRoute, { as: "kim", body: { ...body, id: id() } })).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
    expect((await call(askRoute, { as: "ben", body: { ...body, id: id() } })).status).toBe(200);
  });

  it("hides what broke, but logs it under the reference shown", async () => {
    const log = vi.spyOn(console, "error").mockImplementationOnce(() => {});
    const boom = route({}, () => {
      throw new Error("SELECT secret FROM table");
    });
    const r = await call(boom, { as: "kim" });
    expect(r.status).toBe(500);
    expect(r.data.error).not.toContain("secret");
    expect(r.data.error).toContain(String(log.mock.calls[0][0]).slice(1, 9));
  });

  it("goes by the bytes of a photo, not its declared type", async () => {
    const html = new TextEncoder().encode("<script>alert(1)</script>");
    expect((await call(photoRoute, { as: "kim", form: photoForm(html) })).status).toBe(400);
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  });

  it("reports ready when the database can take a write", () => {
    expect(healthRoute().status).toBe(200);
  });
});
