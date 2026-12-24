/** The phone's queue: nothing in it may be lost or end up under someone else's name. */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { url: string; headers: Headers; body: { ops?: { id: string }[] } };
let kept: Map<string, string>;
let full: boolean;
let sent: Sent[];
let reply: (s: Sent) => Response;
let box: typeof import("@/lib/outbox");
let stop: () => void;

const ok = (s: Sent) => Response.json({ results: (s.body.ops ?? []).map((o) => ({ id: o.id, status: "saved" })) });
const work = (n: number) => ({ id: `op-${n}`, at: "2026-12-01T10:00:00.000Z", type: "work", page: "P1-1", version: 1, work: { kind: "item", item: "i-part-1", choice: 1 } }) as const;
const settle = () => new Promise((r) => setTimeout(r, 20));
const stored = (who: string) => JSON.parse(kept.get(`shopready.outbox.${who}`) ?? "[]") as { id: string }[];

beforeEach(async () => {
  stop?.();
  vi.resetModules();
  kept = new Map();
  full = false;
  sent = [];
  reply = ok;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      kept.set(k, v);
    },
  });
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const s = { url, headers: new Headers(init.headers), body: JSON.parse(String(init.body)) };
    sent.push(s);
    return reply(s);
  });
  box = await import("@/lib/outbox");
});

describe("outbox", () => {
  it("still sends when the phone can't store anything", async () => {
    full = true;
    stop = box.startOutbox("kim", () => {});
    box.put(work(1));
    box.put(work(2));
    await settle();
    expect(sent.flatMap((s) => s.body.ops!.map((o) => o.id)).sort()).toEqual(["op-1", "op-2"]);
    expect(box.readOutbox().waiting).toEqual([]);
  });

  it("says whose work it is, and keeps it when someone else has signed in", async () => {
    stop = box.startOutbox("kim", () => {});
    for (const status of [401, 403]) {
      reply = () => Response.json({ error: "Only a learner can do this." }, { status });
      box.put(work(status));
      await settle();
      expect(sent.at(-1)!.headers.get("x-shopready-user")).toBe("kim");
      expect(stored("kim").map((e) => e.id)).toContain(`op-${status}`);
      expect(box.readOutbox().problem).toMatch(/Sign in/);
    }
  });

  it("a full day offline goes out in requests the server accepts", async () => {
    // The longest builds the bench allows.
    const long = { kind: "loop", steps: Array.from({ length: 300 }, () => ({ do: "join", a: "SB", b: "W1" })) } as const;
    kept.set("shopready.outbox.kim", JSON.stringify(Array.from({ length: 50 }, (_, n) => ({ ...work(n), page: "E2-3", work: long }))));
    reply = (s) => (JSON.stringify(s.body).length > 400_000 ? Response.json({ error: "That's too big." }, { status: 413 }) : ok(s));
    stop = box.startOutbox("kim", () => {});
    await settle();
    expect(box.readOutbox().notices).toEqual([]);
    expect(stored("kim")).toEqual([]);
    expect(sent.filter((s) => JSON.stringify(s.body).length > 400_000)).toEqual([]);
  });
});
