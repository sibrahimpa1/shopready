"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, BookCheck, Clock, ShieldAlert, UserRoundCheck } from "lucide-react";
import { CiteChip } from "./cite-chip";
import type { TutorOutcome } from "@/lib/tutor";

type Reply = TutorOutcome & { escalationId?: string };
type Msg = { id: number; role: "learner"; text: string } | { id: number; role: "tutor"; reply: Reply } | { id: number; role: "queued"; text: string };

const SUGGESTIONS = [
  "Why does a sink need a trap?",
  "Why is there black tape on the white wire?",
  "How do I wire a three-way switch?",
  "Can I test a live circuit on my own?",
];

const QUEUE_KEY = "shopready.queue";
export const learnerName = () => {
  try {
    return localStorage.getItem("shopready.learner") || "Learner 12";
  } catch {
    return "Learner 12";
  }
};

export function TutorChat() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const idRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = () => ++idRef.current;

  useEffect(() => {
    // braces matter: newer browsers return a Promise from scrollIntoView, and an effect must not return one
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  // Questions typed with no signal wait in the phone and go out when it reconnects.
  useEffect(() => {
    const flush = async () => {
      let queued: string[] = [];
      try {
        queued = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
        localStorage.removeItem(QUEUE_KEY);
      } catch {}
      for (const q of queued) await send(q, true);
    };
    window.addEventListener("online", flush);
    if (navigator.onLine) flush();
    return () => window.removeEventListener("online", flush);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send(text: string, fromQueue = false) {
    const q = text.trim();
    if (!q) return;
    if (!fromQueue) setMsgs((m) => [...m, { id: nextId(), role: "learner", text: q }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, learner: learnerName() }),
      });
      const reply = (await res.json()) as Reply;
      setMsgs((m) => [...m.filter((x) => !(x.role === "queued" && x.text === q)), { id: nextId(), role: "tutor", reply }]);
    } catch {
      try {
        const queued = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
        localStorage.setItem(QUEUE_KEY, JSON.stringify([...queued, q]));
      } catch {}
      setMsgs((m) => [...m, { id: nextId(), role: "queued", text: q }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 p-4">
        {msgs.length === 0 && (
          <div className="fade-up space-y-3">
            <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-ink-900">Ask anything about this week&apos;s lessons.</p>
              <p className="mt-1">
                I answer only from pages your instructors approved, and I show you the page. If I can&apos;t back it up, I send your question
                to an instructor instead of guessing.
              </p>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Try</p>
            <div className="flex flex-col items-start gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-full border border-slate-200 px-3 py-1.5 text-left text-sm hover:border-brand-400">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m) =>
          m.role === "learner" ? (
            <div key={m.id} className="fade-up ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-ink-900 px-3.5 py-2 text-sm text-white">
              {m.text}
            </div>
          ) : m.role === "queued" ? (
            <div key={m.id} className="fade-up flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600">
              <Clock className="h-4 w-4" /> No signal. &ldquo;{m.text}&rdquo; is saved and will be sent when you reconnect.
            </div>
          ) : (
            <TutorReply key={m.id} reply={m.reply} />
          ),
        )}
        {busy && (
          <div className="flex gap-1 px-1 py-2" aria-label="Tutor is thinking">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-slate-300" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="sticky bottom-0 flex gap-2 border-t border-slate-100 bg-white p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a part, a step, a rule…"
          className="min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-brand-400 focus:bg-white"
          maxLength={500}
          aria-label="Your question"
        />
        <button disabled={busy || !input.trim()} className="grid h-10 w-10 place-items-center rounded-full bg-brand-400 text-ink-900 disabled:opacity-40" aria-label="Send">
          <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </form>
    </div>
  );
}

function TutorReply({ reply }: { reply: Reply }) {
  if (reply.kind === "answer")
    return (
      <div className="fade-up max-w-[92%] rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-3 text-sm">
        <p className="leading-relaxed">{reply.answer}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {reply.citations.map((c) => (
            <CiteChip key={c.pageId} pageId={c.pageId} title={c.title} />
          ))}
        </div>
        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
          <BookCheck className="h-3 w-3" />
          {reply.mode === "ai" ? "Written only from the cited approved pages" : "Quoted from the cited approved pages"}
        </p>
      </div>
    );
  if (reply.kind === "escalate")
    return (
      <div className="fade-up max-w-[92%] rounded-2xl rounded-bl-md border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950">
        <p className="flex items-center gap-1.5 font-semibold">
          <UserRoundCheck className="h-4 w-4" /> Sent to your instructor
        </p>
        <p className="mt-1 leading-relaxed">
          I can&apos;t back this up with an approved page, so I won&apos;t guess. J. Alvarez will answer, usually before the next session.
        </p>
        {reply.nearMiss.length > 0 && (
          <div className="mt-2">
            <p className="mb-1 text-[11px] text-amber-800">Closest pages while you wait:</p>
            <div className="flex flex-wrap gap-1.5">
              {reply.nearMiss.map((c) => (
                <CiteChip key={c.pageId} pageId={c.pageId} title={c.title} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  return (
    <div className="fade-up max-w-[92%] rounded-2xl rounded-bl-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-950">
      <p className="flex items-center gap-1.5 font-semibold">
        <ShieldAlert className="h-4 w-4 text-red-600" /> Supervised-only: {reply.label}
      </p>
      <p className="mt-1 leading-relaxed">{reply.guidance}</p>
      {reply.citation && (
        <div className="mt-2">
          <CiteChip pageId={reply.citation.pageId} title={reply.citation.title} />
        </div>
      )}
      <p className="mt-2 text-[11px] text-red-800">This rule is set by your instructors. Your instructor can see that you asked.</p>
    </div>
  );
}
