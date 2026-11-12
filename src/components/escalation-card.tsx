"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";
import type { Escalation } from "@/lib/store";

const REASON = {
  no_approved_source: { label: "No approved source", Icon: HelpCircle, cls: "bg-amber-100 text-amber-800" },
  safety: { label: "Supervised-only topic", Icon: ShieldAlert, cls: "bg-red-100 text-red-800" },
  photo_review: { label: "Photo for review", Icon: Camera, cls: "bg-sky-100 text-sky-800" },
} as const;

export function EscalationCard({ esc, nearMiss }: { esc: Escalation; nearMiss: { id: string; title: string }[] }) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const r = REASON[esc.reason];
  const when = new Date(esc.createdAt).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  async function submit() {
    setBusy(true);
    await fetch(`/api/escalations/${esc.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answer, by: "J. Alvarez" }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${r.cls}`}>
          <r.Icon className="h-3.5 w-3.5" /> {r.label}
        </span>
        <span className="text-slate-500">
          {esc.learner} · {when}
        </span>
      </div>
      <p className="mt-2 font-semibold">&ldquo;{esc.question}&rdquo;</p>
      {nearMiss.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">
          Closest approved page{nearMiss.length > 1 ? "s" : ""}: {nearMiss.map((n) => `${n.id} ${n.title}`).join(", ")}
        </p>
      )}
      {esc.status === "answered" ? (
        <p className="mt-3 flex gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {esc.answer} <span className="text-emerald-700">· {esc.answeredBy}</span>
          </span>
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={esc.reason === "safety" ? "e.g. We'll do this together on Thursday." : "Answer the learner…"}
            className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
          />
          <button onClick={submit} disabled={busy || answer.trim().length < 2} className="rounded-xl bg-ink-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            Send answer
          </button>
        </div>
      )}
    </div>
  );
}
