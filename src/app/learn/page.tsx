import Link from "next/link";
import { CircuitBoard, Droplets, MessageCircleQuestion, ShieldAlert, ChevronRight } from "lucide-react";
import { LearnerShell } from "@/components/learner-shell";
import { lessons } from "@/content/lessons";
import { approvedPages } from "@/lib/store";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LearnHome() {
  await requireRole("learner");
  const pages = approvedPages();
  return (
    <LearnerShell title="ShopReady" tab="home">
      <div className="space-y-5 p-4">
        <div className="rounded-2xl bg-ink-900 p-4 text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-400">Next shop session · Thu 8:00</p>
          <p className="mt-1 text-lg font-bold leading-snug">Switch loop &amp; sink drain</p>
          <p className="mt-1 text-sm text-white/70">Read E2 and P1, do both practice tasks, and bring your questions.</p>
          <Link href="/learn/ask" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-400 px-3.5 py-2 text-sm font-bold text-ink-900">
            <MessageCircleQuestion className="h-4 w-4" /> Ask the tutor
          </Link>
        </div>

        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Practice tasks</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/learn/practice/switch-loop" className="rounded-2xl border border-slate-200 p-3.5 hover:border-brand-400">
              <CircuitBoard className="h-6 w-6 text-brand-600" />
              <p className="mt-2 text-sm font-bold">Label a switch loop</p>
              <p className="text-xs text-slate-500">Electrical · E2</p>
            </Link>
            <Link href="/learn/practice/sink-drain" className="rounded-2xl border border-slate-200 p-3.5 hover:border-brand-400">
              <Droplets className="h-6 w-6 text-sky-600" />
              <p className="mt-2 text-sm font-bold">Build a sink drain</p>
              <p className="text-xs text-slate-500">Plumbing · P1</p>
            </Link>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Lessons</h2>
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {lessons.map((l) => {
              const n = pages.filter((p) => p.lessonId === l.id).length;
              return (
                <Link key={l.id} href={`/learn/lesson/${l.id}`} className="flex items-center gap-3 p-3.5 hover:bg-slate-50">
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${
                      l.trade === "electrical" ? "bg-brand-100 text-brand-700" : "bg-sky-100 text-sky-700"
                    }`}
                  >
                    {l.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{l.title}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {n} approved pages · {l.minutes} min
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </Link>
              );
            })}
          </div>
        </section>

        <div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
          <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" />
          <p>
            <b>Supervised-only:</b> live circuits, the panel, gas and torches. The tutor will not walk you through these. Your instructor will.
          </p>
        </div>
      </div>
    </LearnerShell>
  );
}
