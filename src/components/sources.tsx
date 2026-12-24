"use client";
import { useRef, useState } from "react";
import type { Lesson, LessonPage } from "@/content/lessons";
import type { Piece } from "@/lib/diff";
import type { Impact, Settled } from "@/lib/revisions";
import { useSend } from "./use-send";

type Mode = "read" | "edit" | "add";

export function Sources({ pages, lessons, impacts, strict, me }: { pages: LessonPage[]; lessons: Lesson[]; impacts: Record<string, Impact>; strict: string[]; me: string }) {
  const [at, setAt] = useState(Object.keys(impacts)[0] ?? pages.find((p) => p.status === "pending")?.id ?? pages[0].id);
  const [mode, setMode] = useState<Mode>("read");
  const [done, setDone] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  const page = pages.find((p) => p.id === at)!;
  const impact = impacts[at];

  function open(id: string, next: Mode = "read") {
    setAt(id);
    setMode(next);
    setDone(null);
    if (matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "start" }));
  }
  const status = (p: LessonPage) => (impacts[p.id] ? "Draft" : p.status === "pending" ? "To review" : p.status === "rejected" ? "Withdrawn" : "");

  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[minmax(300px,2fr)_5fr]">
      <h1 className="sr-only">Sources</h1>
      <div className="sheet py-3">
        <div className="px-5 pb-2">
          <button onClick={() => open(at, "add")} className="btn w-full">
            Add a page
          </button>
        </div>
        {lessons.map((l) => (
          <section key={l.id} className="mt-2">
            <h2 className="px-5 py-1 font-semibold">
              {l.code} {l.title}
            </h2>
            <ul>
              {pages
                .filter((p) => p.lessonId === l.id)
                .map((p) => {
                  const on = mode !== "add" && p.id === at;
                  return (
                    <li key={p.id}>
                      <button onClick={() => open(p.id)} aria-current={on} className={`flex min-h-10 w-full items-center justify-between gap-3 px-5 py-1.5 text-left ${on ? "bg-pick" : "hover:bg-steel"}`}>
                        <span className={p.status === "rejected" ? "text-mute line-through" : ""}>{p.title}</span>
                        {status(p) && <span className="shrink-0 text-sm font-semibold">{status(p)}</span>}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
      <div ref={detail} className="scroll-mt-2">
        {done && (
          <p role="status" className="sheet mb-2 px-5 py-3 font-medium md:mb-3 md:px-8">
            {done}
          </p>
        )}
        {mode === "add" ? (
          <AddPage lessons={lessons} done={(id) => open(id)} cancel={() => setMode("read")} />
        ) : mode === "edit" ? (
          <EditPage key={at} page={page} draft={impact?.draft} strict={strict.includes(at)} done={() => open(at)} cancel={() => setMode("read")} />
        ) : impact ? (
          <Review key={`${at}${impact.draft.version}`} impact={impact} me={me} onEdit={() => setMode("edit")} onDone={setDone} />
        ) : (
          <ReadPage key={at} page={page} strict={strict.includes(at)} onEdit={() => setMode("edit")} onDone={setDone} />
        )}
      </div>
    </div>
  );
}

const settled = (s?: Settled) =>
  s && (s.answers || s.results)
    ? [s.answers && `${s.answers} ${s.answers === 1 ? "answer" : "answers"} corrected`, s.results && `${s.results} practice ${s.results === 1 ? "result" : "results"} no longer ${s.results === 1 ? "counts" : "count"}`].filter(Boolean).join(", ")
    : null;

function ReadPage({ page, strict, onEdit, onDone }: { page: LessonPage; strict: boolean; onEdit: () => void; onDone: (text: string | null) => void }) {
  const { send, busy, error } = useSend();
  async function set(status: "approved" | "rejected") {
    const r = await send<{ settled?: Settled }>(`/api/pages/${page.id}`, { status }, "PATCH");
    if (r) onDone(settled(r.settled));
  }
  return (
    <section className="sheet p-5 md:p-8" aria-label={page.title}>
      <p className="text-sm text-mute">
        Page {page.id}. {page.status === "approved" ? `Approved by ${page.reviewedBy}, ${page.reviewedAt}` : page.status === "rejected" ? `Withdrawn by ${page.reviewedBy}` : page.source}
      </p>
      <h2 className="mt-1 text-xl font-semibold">{page.title}</h2>
      <div className="mt-4 grid max-w-[70ch] gap-3 text-base leading-[1.6]">
        {page.body.map((b, i) => (
          <p key={i}>{b}</p>
        ))}
      </div>
      <Problem text={error} />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {page.status === "approved" ? (
          <>
            <button onClick={onEdit} className="btn">
              Change
            </button>
            {strict ? (
              <span className="text-sm text-mute">States a supervised-only rule, so it stays.</span>
            ) : (
              <button disabled={busy} onClick={() => set("rejected")} className="btn">
                Withdraw
              </button>
            )}
          </>
        ) : (
          <>
            <button disabled={busy} onClick={() => set("approved")} className="btn btn-go px-8">
              Approve
            </button>
            {page.status === "pending" && (
              <button disabled={busy} onClick={() => set("rejected")} className="btn">
                Reject
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function EditPage({ page, draft, strict, done, cancel }: { page: LessonPage; draft?: LessonPage; strict: boolean; done: () => void; cancel: () => void }) {
  const { send, busy, error } = useSend();
  const from = draft ?? page;
  return (
    <form
      className="sheet grid gap-4 p-5 md:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (await send(`/api/pages/${page.id}/draft`, { base: page.version, draft: draft?.version ?? null, title: f.get("title"), text: f.get("text") })) done();
      }}
    >
      <h2 className="text-xl font-semibold">Change page {page.id}</h2>
      <label className="grid gap-1.5 font-semibold">
        Title
        <input name="title" defaultValue={from.title} required minLength={3} maxLength={120} className="field font-normal" />
      </label>
      <label className="grid gap-1.5 font-semibold">
        Text
        <textarea name="text" defaultValue={from.body.join("\n\n")} required minLength={20} rows={14} className="field font-normal leading-[1.6]" />
      </label>
      {strict && <p className="text-sm text-mute">Supervised-only sentences have to stay word for word. You can add to them.</p>}
      <Problem text={error} />
      <div className="flex gap-2">
        <button disabled={busy} className="btn btn-go px-8">
          Save draft
        </button>
        <button type="button" onClick={cancel} className="btn">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The change itself, then everything that rests on the page. */
function Review({ impact, me, onEdit, onDone }: { impact: Impact; me: string; onEdit: () => void; onDone: (text: string | null) => void }) {
  const { page, draft, diff, practice, answers, permits } = impact;
  const { send, busy, error } = useSend();
  const [keep, setKeep] = useState<string[]>([]);
  const wait = impact.needsSecond && draft.author === me;
  async function decide(approve: boolean) {
    const r = await send<{ settled?: Settled }>(`/api/pages/${page.id}/draft/decision`, approve ? { approve, version: draft.version, keep } : { approve, version: draft.version });
    if (r) onDone(approve ? (settled(r.settled) ?? "Approved") : null);
  }
  return (
    <section className="sheet p-5 md:p-8" aria-label={`Draft of ${page.title}`}>
      <p className="text-sm text-mute">
        Page {page.id}. Draft by {draft.author}
      </p>
      <h2 className="mt-1 text-xl font-semibold">
        <Diff pieces={diff.title} />
      </h2>
      <div className="mt-4 grid max-w-[70ch] gap-3 text-base leading-[1.6]">
        {diff.body.map((d, i) => (
          <p key={i}>
            <Diff pieces={d} />
          </p>
        ))}
      </div>
      {practice.length > 0 && (
        <fieldset className="mt-7 border-t border-line pt-4">
          <legend className="float-left w-full text-lg font-semibold">Still right?</legend>
          <p className="clear-both text-sm text-mute">What you leave unticked closes, and its results stop counting.</p>
          <ul className="mt-2">
            {practice.map((p) => (
              <li key={p.ref} className="border-b border-line last:border-0">
                <label className="flex cursor-pointer items-start gap-3 py-2.5 hover:bg-steel">
                  <input type="checkbox" checked={keep.includes(p.ref)} onChange={(e) => setKeep(e.target.checked ? [...keep, p.ref] : keep.filter((x) => x !== p.ref))} className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
                  <span className="flex-1">
                    {p.name}
                    {p.answer && <span className="block text-sm text-mute">{p.answer}</span>}
                  </span>
                  <span className="shrink-0 text-sm text-mute tabular-nums">
                    {p.results} {p.results === 1 ? "result" : "results"}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {answers.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="text-lg font-semibold">
            {answers.length} {answers.length === 1 ? "answer" : "answers"} to correct
          </h3>
          <ul className="mt-1 divide-y divide-line">
            {answers.map((a) => (
              <li key={a.id} className="py-3">
                <p className="font-semibold">
                  {a.question} <span className="font-normal text-mute">{a.learner}</span>
                </p>
                <p className="mt-1 text-sm text-mute line-through">{a.before}</p>
                <p className="mt-1 text-sm">{a.after ?? "No page answers it any more. It goes to Questions."}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {permits.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="text-lg font-semibold text-stop">Permits that will stop</h3>
          <ul className="mt-1">
            {permits.map((p) => (
              <li key={p.learner + p.name}>
                {p.learner}, {p.name.toLowerCase()}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Problem text={error} />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {wait ? (
          <span className="mr-2 font-semibold">Another instructor has to approve this page.</span>
        ) : (
          <button disabled={busy} onClick={() => decide(true)} className="btn btn-go px-8">
            Approve
          </button>
        )}
        <button onClick={onEdit} className="btn">
          Edit draft
        </button>
        <button disabled={busy} onClick={() => decide(false)} className="btn">
          Discard
        </button>
      </div>
    </section>
  );
}

const Diff = ({ pieces }: { pieces: Piece[] }) =>
  pieces.map((p, i) =>
    p.kind === "same" ? (
      p.text
    ) : p.kind === "added" ? (
      <ins key={i} className="bg-ok-soft decoration-ok">
        {p.text}
      </ins>
    ) : (
      <del key={i} className="bg-stop-soft text-stop">
        {p.text}
      </del>
    ),
  );

const Problem = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="mt-4 font-medium text-stop">
      {text}
    </p>
  ) : null;

function AddPage({ lessons, done, cancel }: { lessons: Lesson[]; done: (id: string) => void; cancel: () => void }) {
  const { send, busy, error } = useSend();
  return (
    <form
      className="sheet grid gap-4 p-5 md:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const r = await send<{ page: { id: string } }>("/api/pages", { lessonId: f.get("lesson"), title: f.get("title"), text: f.get("text") });
        if (r) done(r.page.id);
      }}
    >
      <h2 className="text-xl font-semibold">Add a page</h2>
      <label className="grid gap-1.5 font-semibold">
        Lesson
        <select name="lesson" className="field font-normal">
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code} {l.title}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 font-semibold">
        Title
        <input name="title" required minLength={3} maxLength={120} className="field font-normal" />
      </label>
      <label className="grid gap-1.5 font-semibold">
        Text
        <textarea name="text" required minLength={20} rows={10} placeholder="Leave a blank line between paragraphs" className="field font-normal" />
      </label>
      {error && (
        <p role="alert" className="font-medium text-stop">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button disabled={busy} className="btn btn-go px-8">
          Add for review
        </button>
        <button type="button" onClick={cancel} className="btn">
          Cancel
        </button>
      </div>
    </form>
  );
}
