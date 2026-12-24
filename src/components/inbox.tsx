"use client";
import { BookOpen, Camera, Check, ChevronDown, FileClock, Inbox as InboxIcon, MessageCircleQuestionMark, SendHorizontal, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Question } from "@/lib/store";
import { ago } from "./bits";
import { Alert, Avatar, PageHead } from "./ui";
import { useSend } from "./use-send";

export interface InboxItem extends Question {
  pages: { id: string; title: string; body: string[] }[]; // closest approved pages
}

const WHY: Record<string, string> = { answer: "The page changed", escalate: "No page covers it", supervised: "Supervised-only", photo: "Photo" };

export function Inbox({ items, now }: { items: InboxItem[]; now: number }) {
  const open = items.filter((q) => q.status === "open");
  const [at, setAt] = useState<string | null>(open[0]?.id ?? null);
  const [filter, setFilter] = useState<"all" | "open" | "answered">("all");
  const [text, setText] = useState("");
  const { send, busy, error, setError } = useSend();
  const detail = useRef<HTMLElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const q = items.find((x) => x.id === at) ?? open[0] ?? items[0];
  useEffect(() => {
    setText("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id]);

  if (!q)
    return (
      <>
        <PageHead title="Questions" />
        <div className="card grid justify-items-center gap-3 py-16 text-md text-mute">
          <span className="tile">
            <InboxIcon size={20} aria-hidden="true" />
          </span>
          No questions waiting
        </div>
      </>
    );

  async function answer() {
    const next = open[open.findIndex((x) => x.id === q.id) + 1] ?? open.find((x) => x.id !== q.id);
    if (await send(`/api/questions/${q.id}`, { answer: text })) setAt(next?.id ?? q.id);
  }
  function show(id: string) {
    setAt(id);
    if (matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "start" }));
    else box.current?.focus({ preventScroll: true });
  }
  const shown = items.filter((x) => filter === "all" || (filter === "open") === (x.status === "open"));

  return (
    <>
      <PageHead title="Questions" note={open.length ? `${open.length} waiting` : "All answered"}>
        <div className="seg" role="group" aria-label="Show">
          {(
            [
              ["all", "All", items.length],
              ["open", "Waiting", open.length],
              ["answered", "Answered", items.length - open.length],
            ] as const
          ).map(([id, name, n]) => (
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {name} <span className="ml-1.5 font-medium text-mute tabular-nums">{n}</span>
            </button>
          ))}
        </div>
      </PageHead>
      <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
        <ul className="card grid gap-1 p-2" aria-label="Questions">
          {shown.length === 0 && <li className="px-4 py-10 text-center text-mute">Nothing here</li>}
          {shown.map((x) => (
            <li key={x.id}>
              <button onClick={() => show(x.id)} aria-current={x.id === q.id} className={`flex w-full items-start gap-3 rounded px-3 py-3 text-left ${x.id === q.id ? "bg-soft" : "row-hover"}`}>
                <span className={`tile !h-9 !w-9 ${x.status !== "open" ? "!bg-good-soft !text-good" : x.kind === "supervised" ? "!bg-bad-soft !text-bad" : x.id === q.id ? "!bg-white" : ""}`}>{x.status !== "open" ? <Check size={17} aria-hidden="true" /> : <KindIcon kind={x.kind} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{x.question}</span>
                  <span className="mt-0.5 block text-sm text-mute">
                    {x.learner}, {ago(x.askedAt, now)}
                    {x.status === "answered" && ", answered"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <section ref={detail} className="card pad scroll-mt-22 md:!p-7" aria-label="Selected question">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Avatar name={q.learner} />
            <p className="mr-auto leading-tight">
              <span className="block font-semibold">{q.learner}</span>
              <span className="block text-sm text-mute">{ago(q.askedAt, now)}</span>
            </p>
            <span className={`badge ${q.kind === "supervised" ? "bad" : q.kind === "answer" ? "warn" : "accent"}`}>{WHY[q.kind]}</span>
          </div>
          <h2 className="mt-5 text-xl">{q.question}</h2>
          {q.kind === "photo" && <Photo key={q.id} id={q.id} alt={`Board photo from ${q.learner}`} />}
          {q.status === "answered" ? (
            <div className="well mt-5 px-4 py-3.5">
              <p className="text-md">{q.answer}</p>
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
                <div className="mt-3">
                  <Alert>{error}</Alert>
                </div>
              )}
              <button disabled={busy || text.trim().length < 2} className="btn btn-go mt-3 px-7">
                <SendHorizontal size={16} aria-hidden="true" /> Send
              </button>
            </form>
          )}
          {q.pages.length > 0 && (
            <div className="mt-8">
              <h3 className="text-md">Closest approved {q.pages.length > 1 ? "pages" : "page"}</h3>
              <div className="mt-3 grid gap-2">
                {q.pages.map((p) => (
                  <details key={p.id} className="well group" open={q.pages.length === 1}>
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded px-4 py-2 font-semibold [&::-webkit-details-marker]:hidden">
                      <BookOpen size={16} className="shrink-0 text-accent-ink" aria-hidden="true" />
                      <span className="flex-1">
                        {p.id} {p.title}
                      </span>
                      <ChevronDown size={16} className="shrink-0 text-mute transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="grid max-w-[74ch] gap-2 px-4 pb-4 pt-1 text-mute">
                      {p.body.map((b, i) => (
                        <p key={i}>{b}</p>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function KindIcon({ kind }: { kind: Question["kind"] }) {
  const Icon = kind === "supervised" ? ShieldAlert : kind === "photo" ? Camera : kind === "answer" ? FileClock : MessageCircleQuestionMark;
  return <Icon size={17} aria-hidden="true" />;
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
  return src && <img src={src} alt={alt} className="mt-4 max-h-[420px] rounded border border-line" />;
}
