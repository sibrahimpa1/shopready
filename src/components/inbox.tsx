"use client";
import { useEffect, useRef, useState } from "react";
import type { Question } from "@/lib/store";
import { ago } from "./bits";
import { useSend } from "./use-send";

export interface InboxItem extends Question {
  pages: { id: string; title: string; body: string[] }[]; // closest approved pages
}

const WHY: Record<string, string> = { answer: "The page behind the answer changed", escalate: "No page covers it", supervised: "Supervised-only", photo: "Photo" };

export function Inbox({ items, now }: { items: InboxItem[]; now: number }) {
  const open = items.filter((q) => q.status === "open");
  const [at, setAt] = useState<string | null>(open[0]?.id ?? null);
  const [text, setText] = useState("");
  const { send, busy, error, setError } = useSend();
  const box = useRef<HTMLTextAreaElement>(null);
  const q = items.find((x) => x.id === at) ?? open[0] ?? items[0];
  useEffect(() => {
    setText("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id]);

  if (!q) return <div className="sheet p-8 text-lg">No questions waiting.</div>;

  async function answer() {
    const next = open[open.findIndex((x) => x.id === q.id) + 1] ?? open.find((x) => x.id !== q.id);
    if (await send(`/api/questions/${q.id}`, { answer: text })) setAt(next?.id ?? q.id);
  }

  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[minmax(300px,2fr)_5fr]">
      <h1 className="sr-only">Questions</h1>
      <ul className="sheet divide-y divide-line overflow-hidden" aria-label="Questions">
        {items.map((x) => (
          <li key={x.id}>
            <button
              onClick={() => {
                setAt(x.id);
                box.current?.focus({ preventScroll: true });
              }}
              aria-current={x.id === q.id}
              className={`block w-full px-5 py-3 text-left ${x.id === q.id ? "bg-pick" : "hover:bg-steel"}`}
            >
              <span className={`block ${x.status === "open" ? "font-semibold" : "text-mute"}`}>{x.question}</span>
              <span className="mt-0.5 block text-sm text-mute">
                {x.learner}, {ago(x.askedAt, now)}
                {x.status === "answered" ? ", answered" : x.kind === "supervised" ? <span className="font-semibold text-stop">, supervised-only</span> : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <section className="sheet p-5 md:p-7" aria-label="Selected question">
        <p className="text-sm text-mute">
          {q.learner}, {ago(q.askedAt, now)}. <span className={q.kind === "supervised" ? "font-semibold text-stop" : ""}>{WHY[q.kind]}</span>
        </p>
        <h2 className="mt-1 text-xl font-semibold">{q.question}</h2>
        {q.kind === "photo" && <Photo key={q.id} id={q.id} alt={`Board photo from ${q.learner}`} />}
        {q.status === "answered" ? (
          <div className="mt-5">
            <p className="text-base">{q.answer}</p>
            <p className="mt-1 text-sm text-mute">
              {q.answeredBy}, {ago(q.answeredAt!, now)}
            </p>
          </div>
        ) : (
          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              void answer();
            }}
          >
            <label className="font-semibold" htmlFor="answer">
              Answer
            </label>
            <textarea id="answer" ref={box} value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000} className="field mt-1.5" />
            {error && (
              <p role="alert" className="mt-2 font-medium text-stop">
                {error}
              </p>
            )}
            <button disabled={busy || text.trim().length < 2} className="btn btn-go mt-3 px-8">
              Send
            </button>
          </form>
        )}
        {q.pages.length > 0 && (
          <div className="mt-8 border-t border-line pt-5">
            <h3 className="font-semibold">Closest approved {q.pages.length > 1 ? "pages" : "page"}</h3>
            {q.pages.map((p) => (
              <details key={p.id} className="mt-2" open={q.pages.length === 1}>
                <summary className="cursor-pointer py-1 font-medium">
                  {p.id} {p.title}
                </summary>
                <div className="mt-1 grid max-w-[70ch] gap-2 text-mute">
                  {p.body.map((b, i) => (
                    <p key={i}>{b}</p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Photo({ id, alt }: { id: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url: string | undefined;
    let gone = false;
    fetch(`/api/questions/${id}/photo`)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => !gone && setSrc((url = URL.createObjectURL(b))))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  if (failed) return <p className="mt-4 text-mute">The photo didn&apos;t load.</p>;
  // eslint-disable-next-line @next/next/no-img-element
  return src && <img src={src} alt={alt} className="mt-4 max-h-[420px] rounded" />;
}
