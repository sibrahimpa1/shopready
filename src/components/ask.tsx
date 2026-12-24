"use client";
import { useEffect, useRef, useState } from "react";
import type { Question } from "@/lib/store";
import { ago, PageLink } from "./bits";
import { useLearner } from "./learner";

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
    <div className="sheet mx-auto flex min-h-[calc(100dvh-140px)] max-w-3xl flex-col">
      <h1 className="sr-only">Ask</h1>
      <ol className="flex flex-1 flex-col justify-end gap-6 px-5 py-6 md:px-8">
        {count === 0 && (
          <li className="my-auto">
            <ul className="grid gap-1">
              {TRY.map((t) => (
                <li key={t}>
                  <button onClick={() => send(t)} className="link min-h-11 text-left text-base">
                    {t}
                  </button>
                </li>
              ))}
            </ul>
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
            <p role="status" className="mt-2 text-mute">
              {outbox.offline ? "Waiting for signal" : "Looking"}
            </p>
          </li>
        ))}
        <li ref={end} aria-hidden="true" className="scroll-mb-40" />
      </ol>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="sticky bottom-14 flex gap-2 rounded-b border-t border-line bg-white p-3 md:bottom-0 md:px-8 md:py-4"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a part, a step or a rule" className="field" maxLength={500} aria-label="Your question" />
        <button disabled={text.trim().length < 2} className="btn btn-go">
          Ask
        </button>
      </form>
    </div>
  );
}

const Asked = ({ text, when }: { text: string; when?: string }) => (
  <p className="ml-auto w-fit max-w-[85%] rounded bg-pick px-4 py-2.5 font-medium">
    {text}
    {when && <span className="ml-2 whitespace-nowrap text-xs font-normal text-mute">{when}</span>}
  </p>
);

function Reply({ q }: { q: Question }) {
  const o = q.outcome;
  if (q.status === "answered")
    return (
      <div className="mt-3 max-w-[92%]">
        {o.kind === "supervised" && <p className="mb-1 font-semibold text-stop">Supervised-only: {o.label.toLowerCase()}</p>}
        <p className="text-base">{q.answer}</p>
        <p className="mt-1 text-sm text-mute">{q.answeredBy}</p>
      </div>
    );
  if (o.kind === "answer" && q.correction) {
    const c = q.correction.outcome;
    return (
      <div className="mt-3 max-w-[92%]">
        <p className="text-base text-mute line-through">{o.answer}</p>
        <p className="mt-3 font-semibold">Page {q.correction.page} changed</p>
        {c.kind === "answer" ? (
          <>
            <p className="mt-1 text-base">{c.answer}</p>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {c.citations.map((x) => (
                <PageLink key={x.pageId} id={x.pageId} title={x.title} />
              ))}
            </p>
          </>
        ) : (
          <p className="mt-1 text-base">No approved page covers this now. Your instructor has it.</p>
        )}
      </div>
    );
  }
  if (o.kind === "answer")
    return (
      <div className="mt-3 max-w-[92%]">
        <p className="text-base">{o.answer}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {o.citations.map((c) => (
            <PageLink key={c.pageId} id={c.pageId} title={c.title} />
          ))}
        </p>
      </div>
    );
  if (o.kind === "supervised")
    return (
      <div className="mt-3 max-w-[92%] rounded border-2 border-stop p-4">
        <p className="font-semibold text-stop">Supervised-only: {o.label.toLowerCase()}</p>
        <p className="mt-1 text-base">{o.guidance}</p>
        {o.citation && (
          <p className="mt-2">
            <PageLink id={o.citation.pageId} title={o.citation.title} />
          </p>
        )}
      </div>
    );
  return (
    <div className="mt-3 max-w-[92%]">
      <p className="text-base font-semibold">{o.kind === "photo" ? "Your photo is with your instructor." : "No approved page covers this. Your instructor has it."}</p>
      {o.kind === "escalate" && o.nearMiss.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <span className="text-sm text-mute">Closest:</span>
          {o.nearMiss.map((c) => (
            <PageLink key={c.pageId} id={c.pageId} title={c.title} />
          ))}
        </p>
      )}
    </div>
  );
}
