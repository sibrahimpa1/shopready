"use client";
import { useState } from "react";
import type { Lesson, LessonPage } from "@/content/lessons";
import { useSend } from "./use-send";

export function Sources({ pages, lessons }: { pages: LessonPage[]; lessons: Lesson[] }) {
  const [at, setAt] = useState(pages.find((p) => p.status === "pending")?.id ?? pages[0].id);
  const [adding, setAdding] = useState(false);
  const { send, busy, error } = useSend();
  const page = pages.find((p) => p.id === at)!;
  const status = (p: LessonPage) => (p.status === "approved" ? "" : p.status === "pending" ? "To review" : "Withdrawn");

  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[minmax(300px,2fr)_5fr]">
      <h1 className="sr-only">Sources</h1>
      <div className="sheet py-3">
        <div className="px-5 pb-2">
          <button onClick={() => setAdding(true)} className="btn w-full">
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
                .map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => (setAt(p.id), setAdding(false))}
                      aria-current={!adding && p.id === at}
                      className={`flex min-h-10 w-full items-center justify-between gap-3 px-5 py-1.5 text-left ${!adding && p.id === at ? "bg-pick" : "hover:bg-steel"}`}
                    >
                      <span className={p.status === "rejected" ? "text-mute line-through" : ""}>{p.title}</span>
                      {status(p) && <span className="shrink-0 text-sm font-semibold">{status(p)}</span>}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      {adding ? (
        <AddPage lessons={lessons} done={(id) => (setAt(id), setAdding(false))} cancel={() => setAdding(false)} />
      ) : (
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
          {error && (
            <p role="alert" className="mt-4 font-medium text-stop">
              {error}
            </p>
          )}
          <div className="mt-6 flex gap-2">
            {page.status !== "approved" && (
              <button disabled={busy} onClick={() => send(`/api/pages/${page.id}`, { status: "approved" }, "PATCH")} className="btn btn-go px-8">
                Approve
              </button>
            )}
            {page.status !== "rejected" && (
              <button disabled={busy} onClick={() => send(`/api/pages/${page.id}`, { status: "rejected" }, "PATCH")} className="btn">
                {page.status === "approved" ? "Withdraw" : "Reject"}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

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
