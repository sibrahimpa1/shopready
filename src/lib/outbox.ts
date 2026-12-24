"use client";
/**
 * Work done on this phone, kept until the server has it. Everything goes through
 * here, signal or not, so there is one path to get right. Ids are made on the phone
 * and the server stores each once, so sending twice is harmless.
 */
import type { Work } from "./practice";
import type { SyncResult } from "./attempts";

export type Entry =
  | { id: string; at: string; type: "work"; page: string; version: number; work: Work }
  | { id: string; at: string; type: "question"; question: string };

export interface Notice {
  id: string;
  text: string;
}

export interface Outbox {
  waiting: Entry[];
  notices: Notice[]; // results the server didn't count, and why
  sending: boolean;
  offline: boolean;
  problem: string | null;
}

const EMPTY: Outbox = { waiting: [], notices: [], sending: false, offline: false, problem: null };
export const SERVER_OUTBOX = EMPTY;

let owner = "";
let state: Outbox = EMPTY;
const listeners = new Set<() => void>();
let onDelivered: () => void = () => {};
let retry: ReturnType<typeof setTimeout> | undefined;
let failures = 0;

const key = (what: string) => `shopready.${what}.${owner}`;
function load<T>(what: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(what)) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function set(patch: Partial<Outbox>) {
  state = { ...state, ...patch };
  try {
    if (patch.waiting) localStorage.setItem(key("outbox"), JSON.stringify(state.waiting));
    if (patch.notices) localStorage.setItem(key("notices"), JSON.stringify(state.notices));
  } catch {
    state = { ...state, problem: "This phone's storage is full. Keep the app open until everything is sent." };
  }
  listeners.forEach((l) => l());
}

export const readOutbox = () => state;
export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function startOutbox(userId: string, delivered: () => void): () => void {
  owner = userId;
  onDelivered = delivered;
  set({ ...EMPTY, waiting: load<Entry>("outbox"), notices: load<Notice>("notices"), offline: !navigator.onLine });
  const online = () => (set({ offline: false }), (failures = 0), void flush());
  const offline = () => set({ offline: true });
  // Another tab may have sent or added something.
  const elsewhere = (e: StorageEvent) => e.key === key("outbox") && ((state = { ...state, waiting: load<Entry>("outbox") }), listeners.forEach((l) => l()));
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  window.addEventListener("storage", elsewhere);
  void flush();
  return () => {
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
    window.removeEventListener("storage", elsewhere);
    clearTimeout(retry);
  };
}

export function put(entry: Entry): void {
  set({ waiting: [...load<Entry>("outbox"), entry] });
  failures = 0;
  void flush();
}

export const dismiss = (id: string) => set({ notices: state.notices.filter((n) => n.id !== id) });

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });

const drop = (ids: string[], notices: Notice[] = []) =>
  set({ waiting: load<Entry>("outbox").filter((e) => !ids.includes(e.id)), ...(notices.length ? { notices: [...notices, ...state.notices].slice(0, 10) } : {}) });

export async function flush(): Promise<void> {
  if (state.sending || state.waiting.length === 0) return;
  set({ sending: true, problem: null });
  // One tab at a time.
  const locks = navigator.locks;
  const sent = locks ? await locks.request("shopready-outbox", { ifAvailable: true }, (lock) => (lock ? sendAll() : false)) : await sendAll();
  set({ sending: false });
  if (sent) {
    failures = 0;
    onDelivered();
  }
  if (state.waiting.length > 0 && navigator.onLine) {
    clearTimeout(retry);
    retry = setTimeout(flush, Math.min(60_000, 2_000 * 2 ** failures++));
  }
}

/** Oldest first. Returns whether anything reached the server. */
async function sendAll(): Promise<boolean> {
  let any = false;
  for (;;) {
    const waiting = load<Entry>("outbox");
    if (waiting.length === 0) return any;
    const first = waiting[0];
    try {
      const batch = first.type === "work" ? waiting.filter((e) => e.type === "work").slice(0, 50) : [first];
      const res = first.type === "work" ? await post("/api/sync", { ops: batch }) : await post("/api/ask", { id: first.id, question: first.question });
      if (res.status === 401) return set({ problem: "Sign in again to send your work." }), any;
      if (res.status === 429 || res.status >= 500) return any;
      const data = await res.json();
      any = true;
      if (!res.ok) drop(batch.map((e) => e.id), [{ id: first.id, text: data.error }]);
      else if (first.type === "question") drop([first.id]);
      else {
        const results = data.results as SyncResult[];
        drop(
          batch.map((e) => e.id),
          results.filter((r) => r.note).map((r) => ({ id: r.id, text: r.note! })),
        );
      }
      set({ offline: false });
    } catch {
      set({ offline: true });
      return any;
    }
  }
}
