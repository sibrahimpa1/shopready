"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Lesson } from "@/content/lessons";

export function AddMaterial({ lessons }: { lessons: Lesson[] }) {
  const [lessonId, setLessonId] = useState(lessons[0].id);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();

  async function add() {
    const res = await fetch("/api/pages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId, title, text, source: "Pasted by J. Alvarez" }),
    }).then((r) => r.json());
    if (res.error) return setMsg(res.error);
    setMsg(`Added ${res.page.id} as pending. Approve it above to make it available to the tutor.`);
    setTitle("");
    setText("");
    router.refresh();
  }

  return (
    <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <h3 className="font-bold">Add material</h3>
      <p className="mt-1 text-sm text-slate-600">Paste a handout section. Blank lines split it into passages the tutor can cite. In the pilot this also takes PDFs and slide decks.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[200px_1fr]">
        <select value={lessonId} onChange={(e) => setLessonId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code} · {l.title}
            </option>
          ))}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Page title" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Paste the approved text…" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
      <div className="mt-2 flex items-center gap-3">
        <button onClick={add} className="rounded-xl bg-ink-900 px-4 py-2 text-sm font-semibold text-white">
          Add as pending
        </button>
        {msg && <p className="text-sm text-slate-600">{msg}</p>}
      </div>
    </div>
  );
}
