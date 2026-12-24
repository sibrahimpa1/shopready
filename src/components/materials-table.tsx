"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Lesson, LessonPage } from "@/content/lessons";

const BADGE = {
  approved: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-slate-200 text-slate-600",
  superseded: "bg-slate-200 text-slate-600",
} as const;

export function MaterialsTable({ pages, lessons }: { pages: LessonPage[]; lessons: Lesson[] }) {
  const [open, setOpen] = useState<string | null>(pages.find((p) => p.status === "pending")?.id ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function set(id: string, status: LessonPage["status"]) {
    setBusy(id);
    const res = await fetch(`/api/pages/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setError(res.ok ? null : (await res.json()).error);
    setBusy(null);
    router.refresh();
  }

  const sorted = [...pages].sort((a, b) => (a.status === "pending" ? -1 : 0) - (b.status === "pending" ? -1 : 0) || a.id.localeCompare(b.id));

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      {error && <p role="alert" className="bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-4 py-2.5">Page</th>
            <th className="px-4 py-2.5">Title</th>
            <th className="hidden px-4 py-2.5 md:table-cell">Source / reviewer</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="px-4 py-2.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sorted.map((p) => {
            const lesson = lessons.find((l) => l.id === p.lessonId);
            return (
              <FragmentRow key={p.id}>
                <tr className={p.status === "pending" ? "bg-amber-50/40" : ""}>
                  <td className="px-4 py-2.5 font-mono text-xs">{p.id}</td>
                  <td className="px-4 py-2.5">
                    <button onClick={() => setOpen(open === p.id ? null : p.id)} className="text-left font-medium hover:underline">
                      {p.title}
                    </button>
                    <span className="block text-xs text-slate-500">{lesson?.title}</span>
                  </td>
                  <td className="hidden px-4 py-2.5 text-xs text-slate-500 md:table-cell">
                    {p.status === "pending" ? p.source : `${p.reviewedBy ?? ""} · ${p.reviewedAt ?? ""}`}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BADGE[p.status]}`}>{p.status}</span>
                  </td>
                  <td className="space-x-1 whitespace-nowrap px-4 py-2.5 text-right">
                    {p.status !== "approved" && (
                      <button disabled={busy === p.id} onClick={() => set(p.id, "approved")} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">
                        Approve
                      </button>
                    )}
                    {p.status !== "rejected" && (
                      <button disabled={busy === p.id} onClick={() => set(p.id, "rejected")} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold">
                        {p.status === "approved" ? "Withdraw" : "Reject"}
                      </button>
                    )}
                  </td>
                </tr>
                {open === p.id && (
                  <tr>
                    <td colSpan={5} className="bg-slate-50 px-4 py-3">
                      <div className="max-w-3xl space-y-1.5 text-sm text-slate-700">
                        {p.body.map((b, i) => (
                          <p key={i}>{b}</p>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </FragmentRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
