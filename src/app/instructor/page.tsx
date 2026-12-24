import { InstructorShell } from "@/components/instructor-shell";
import { EscalationCard } from "@/components/escalation-card";
import { allPages, inbox } from "@/lib/store";
import { requireRole } from "@/lib/session";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function InstructorQueue() {
  await requireRole("instructor");
  const esc = inbox();
  const open = esc.filter((e) => e.status === "open");
  const answered = esc.filter((e) => e.status === "answered");
  const pending = allPages().filter((p) => p.status === "pending");
  const pages = allPages();
  const titleOf = (id: string) => pages.find((p) => p.id === id)?.title ?? id;

  return (
    <InstructorShell active="queue">
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { n: open.length, l: "Questions waiting", c: "text-amber-600" },
          { n: open.filter((e) => e.kind === "supervised").length, l: "Supervised-only asks", c: "text-red-600" },
          { n: pending.length, l: "Pages waiting for review", c: "text-sky-700", href: "/instructor/materials" },
        ].map((s) => (
          <div key={s.l} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p className={`text-3xl font-extrabold ${s.c}`}>{s.n}</p>
            <p className="text-sm text-slate-600">
              {s.href ? (
                <Link href={s.href} className="underline decoration-slate-300 hover:decoration-slate-600">
                  {s.l}
                </Link>
              ) : (
                s.l
              )}
            </p>
          </div>
        ))}
      </div>

      <h2 className="mb-1 text-lg font-bold">Learner questions the tutor could not back up</h2>
      <p className="mb-4 text-sm text-slate-600">
        The tutor never guesses. Each question here had no approved page that covers it, touched a supervised-only topic, or is a photo for
        review. A good answer is often a new page: add it in Approved materials and the tutor can use it after you approve it.
      </p>
      <div className="space-y-3">
        {open.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">Nothing waiting.</p>}
        {open.map((e) => (
          <EscalationCard key={e.id} esc={e} nearMiss={e.near.map((id) => ({ id, title: titleOf(id) }))} />
        ))}
      </div>

      {answered.length > 0 && (
        <>
          <h3 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wider text-slate-400">Answered</h3>
          <div className="space-y-3">
            {answered.map((e) => (
              <EscalationCard key={e.id} esc={e} nearMiss={[]} />
            ))}
          </div>
        </>
      )}
    </InstructorShell>
  );
}
