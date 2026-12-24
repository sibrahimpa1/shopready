"use client";
import { ArrowUpRight, BookOpen, Lightbulb, MessageCircleQuestionMark, SendHorizontal, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Question } from "@/lib/store";
import { ago, PageLink } from "./bits";
import { useLearner } from "./learner";
import { CardHead } from "./ui";

const TRY = ["Why does a sink need a trap?", "Why is there black tape on the white wire?", "How do I wire a three-way switch?", "Can I test a live circuit on my own?"];

export function Ask({ history }: { history: Question[] }) {
  const { ask, outbox, now } = useLearner();
  const [text, setText] = useState("");
  const end = useRef<HTMLLIElement>(null);
  const waiting = outbox.waiting.flatMap((e) => (e.type === "question" ? [e] : []));
  const count = history.length + waiting.length;

  useEffect(() => {
    if (count) end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  function send(q: string) {
    if (q.trim().length < 2) return;
    ask(q.trim());
    setText("");
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="card flex min-h-[calc(100dvh-206px)] flex-col md:min-h-[calc(100dvh-160px)]" aria-label="Questions and answers">
        <div className="pad border-b border-line !py-4">
          <CardHead icon={<MessageCircleQuestionMark size={13} />} title="Ask" as="h1" note="From approved pages" />
        </div>
        <ul className="flex flex-1 flex-col justify-end gap-7 px-4 py-6 md:px-7">
          {count === 0 && (
            <li className="my-auto lg:hidden">
              <Try send={send} />
            </li>
          )}
          {count === 0 && (
            <li className="my-auto hidden justify-items-center gap-3 text-center text-mute lg:grid">
              <span className="tile">
                <MessageCircleQuestionMark size={20} aria-hidden="true" />
              </span>
              Nothing asked yet
            </li>
          )}
          {history.map((q) => (
            <li key={q.id}>
              <Asked text={q.question} when={ago(q.askedAt, now)} />
              <Reply q={q} />
            </li>
          ))}
          {waiting.map((q) => (
            <li key={q.id}>
              <Asked text={q.question} />
              <p role="status" className="badge mt-3">
                {outbox.offline ? "Waiting for signal" : "Looking"}
              </p>
            </li>
          ))}
          <li ref={end} aria-hidden="true" className="scroll-mb-40" />
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="sticky bottom-[84px] flex gap-2 rounded-b-lg border-t border-line bg-white p-3 md:bottom-0 md:px-6 md:py-4"
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a part, a step or a rule" className="field min-h-11" maxLength={500} aria-label="Your question" />
          <button disabled={text.trim().length < 2} className="btn btn-go min-h-11">
            <SendHorizontal size={17} aria-hidden="true" /> Ask
          </button>
        </form>
      </section>
      <aside className="card pad sticky top-22 hidden lg:block" aria-label="Try one of these">
        <Try send={send} />
      </aside>
    </div>
  );
}

const Try = ({ send }: { send: (q: string) => void }) => (
  <>
    <CardHead icon={<Lightbulb size={13} />} title="Try one" />
    <ul className="mt-4 grid gap-2">
      {TRY.map((t) => (
        <li key={t}>
          <button onClick={() => send(t)} className="well flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left font-medium transition-colors hover:border-[#f0c4a4] hover:bg-soft">
            <span className="flex-1">{t}</span>
            <ArrowUpRight size={16} className="shrink-0 text-accent-ink" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  </>
);

const Asked = ({ text, when }: { text: string; when?: string }) => (
  <div className="ml-auto w-fit max-w-[85%]">
    <p className="rounded-[18px] rounded-br-[6px] bg-(image:--brand-text) px-4 py-2.5 font-medium text-white">{text}</p>
    {when && <p className="mt-1 pr-1 text-right text-xs text-mute">{when}</p>}
  </div>
);

const Bubble = ({ children, tone = "" }: { children: React.ReactNode; tone?: string }) => (
  <div className="mt-3 flex max-w-[94%] items-start gap-3">
    <span className={`tile !h-8 !w-8 !rounded-[10px] ${tone ? "!bg-bad-soft !text-bad" : ""}`} aria-hidden="true">
      {tone ? <ShieldAlert size={16} /> : <BookOpen size={16} />}
    </span>
    <div className={`min-w-0 rounded-[18px] rounded-tl-[6px] border px-4 py-3 ${tone || "border-line bg-well"}`}>{children}</div>
  </div>
);
const Pages = ({ from }: { from: { pageId: string; title: string }[] }) => (
  <p className="mt-2.5 flex flex-wrap gap-1.5">
    {from.map((c) => (
      <PageLink key={c.pageId} id={c.pageId} title={c.title} />
    ))}
  </p>
);

function Reply({ q }: { q: Question }) {
  const o = q.outcome;
  const stopped = o.kind === "supervised" && <p className="mb-1 font-semibold text-bad">Supervised-only: {o.label.toLowerCase()}</p>;
  if (q.status === "answered")
    return (
      <Bubble>
        {stopped}
        <p>{q.answer}</p>
        <p className="mt-1 text-sm text-mute">{q.answeredBy}</p>
      </Bubble>
    );
  if (o.kind === "answer" && q.correction) {
    const c = q.correction.outcome;
    return (
      <Bubble>
        <p className="text-mute line-through">{o.answer}</p>
        <p className="mt-3">
          <span className="badge warn">Page {q.correction.page} changed</span>
        </p>
        {c.kind === "answer" ? (
          <>
            <p className="mt-2">{c.answer}</p>
            <Pages from={c.citations} />
          </>
        ) : (
          <p className="mt-2">No approved page covers this now. Your instructor has it.</p>
        )}
      </Bubble>
    );
  }
  if (o.kind === "answer")
    return (
      <Bubble>
        <p>{o.answer}</p>
        <Pages from={o.citations} />
      </Bubble>
    );
  if (o.kind === "supervised")
    return (
      <Bubble tone="border-[#f6cfd6] bg-bad-soft">
        {stopped}
        <p>{o.guidance}</p>
        {o.citation && <Pages from={[o.citation]} />}
      </Bubble>
    );
  return (
    <Bubble>
      <p className="font-semibold">{o.kind === "photo" ? "Your photo is with your instructor." : "No approved page covers this. Your instructor has it."}</p>
      {o.kind === "escalate" && o.nearMiss.length > 0 && (
        <>
          <p className="mt-2 text-sm text-mute">Closest</p>
          <Pages from={o.nearMiss} />
        </>
      )}
    </Bubble>
  );
}
