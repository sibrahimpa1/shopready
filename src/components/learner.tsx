"use client";
import { Send, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { User } from "@/content/roster";
import type { SkillId } from "@/content/skills";
import { at } from "@/lib/base";
import { estimateAll, type Attempt, type Estimates } from "@/lib/mastery";
import { dismiss, flush, put, readOutbox, SERVER_OUTBOX, startOutbox, subscribe, type Outbox } from "@/lib/outbox";
import { grade, pageFor, type Grade, type Work } from "@/lib/practice";
import { Shell } from "./shell";

export interface LearnerState {
  me: User;
  demo: boolean;
  now: number;
  attempts: Attempt[];
  versions: Record<string, number>; // approved page -> version
  items: string[]; // questions that may be asked
  tasks: string[]; // bench tasks that are open
  session: { heldOn: string; blocks: { name: string; skill: SkillId | null }[] } | null;
}

interface Learner extends LearnerState {
  est: Estimates;
  outbox: Outbox;
  /** Grade here and now, keep it on the phone, send it when there is signal. */
  submit(work: Work): Grade;
  ask(question: string): void;
}

const Ctx = createContext<Learner | null>(null);
export const useLearner = () => useContext(Ctx)!;

let saving: ReturnType<typeof setTimeout> | undefined;
/** Refresh the copies kept for offline, once things have settled. */
const savePages = () => {
  clearTimeout(saving);
  saving = setTimeout(() => navigator.serviceWorker?.controller?.postMessage({ type: "save-pages" }), 2_500);
};

export function LearnerApp({ state, children }: { state: LearnerState; children: React.ReactNode }) {
  const router = useRouter();
  const outbox = useSyncExternalStore(subscribe, readOutbox, () => SERVER_OUTBOX);
  const [now, setNow] = useState(state.now);

  useEffect(
    () =>
      startOutbox(state.me.id, () => {
        router.refresh();
        savePages();
      }),
    [state.me.id, router],
  );
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(at("/sw.js"))
      .then(async () => {
        const reg = await navigator.serviceWorker.ready;
        const urls = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => u.startsWith(location.origin) && u.includes("/_next/static/"));
        reg.active?.postMessage({ type: "save-assets", urls });
        reg.active?.postMessage({ type: "save-pages" });
      })
      .catch(() => {});
  }, []);

  const value = useMemo<Learner>(() => {
    const known = new Set(state.attempts.map((a) => a.id));
    const local = outbox.waiting.flatMap((e): Attempt[] =>
      e.type === "work" && !known.has(e.id) ? [{ ...grade(e.work), id: e.id, kind: e.work.kind, at: e.at, counts: state.versions[e.page] === e.version }] : [],
    );
    const attempts = [...state.attempts, ...local];
    return {
      ...state,
      now,
      attempts,
      est: estimateAll(attempts, now),
      outbox,
      submit(work) {
        const page = pageFor(work);
        put({ id: crypto.randomUUID(), at: new Date().toISOString(), type: "work", page, version: state.versions[page] ?? 1, work });
        return grade(work);
      },
      ask: (question) => put({ id: crypto.randomUUID(), at: new Date().toISOString(), type: "question", question }),
    };
  }, [state, outbox, now]);

  return (
    <Ctx.Provider value={value}>
      <Shell user={state.me} demo={state.demo} status={<SyncStatus outbox={outbox} />}>
        {(outbox.problem || outbox.notices.length > 0) && (
          <div role="status" className="card grid gap-2 px-5 py-3.5">
            {outbox.problem && <p className="font-semibold text-bad">{outbox.problem}</p>}
            {outbox.notices.map((n) => (
              <p key={n.id} className="flex items-center justify-between gap-4">
                {n.text}
                <button onClick={() => dismiss(n.id)} className="btn btn-small shrink-0">
                  Got it
                </button>
              </p>
            ))}
          </div>
        )}
        {children}
      </Shell>
    </Ctx.Provider>
  );
}

function SyncStatus({ outbox }: { outbox: Outbox }) {
  const n = outbox.waiting.length;
  if (outbox.offline)
    return (
      <span role="status" className="badge warn">
        <WifiOff size={13} aria-hidden="true" />
        No signal{n > 0 && `, ${n} to send`}
      </span>
    );
  if (n === 0) return null;
  return (
    <button onClick={() => void flush()} className="badge accent">
      <Send size={12} aria-hidden="true" />
      {outbox.sending ? "Sending" : "Send"} {n}
    </button>
  );
}
