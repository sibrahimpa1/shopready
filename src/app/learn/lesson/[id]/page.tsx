import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { LearnerShell } from "@/components/learner-shell";
import { lessonById } from "@/content/lessons";
import { approvedPages } from "@/lib/store";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("learner");
  const { id } = await params;
  const lesson = lessonById(id);
  if (!lesson) notFound();
  const pages = approvedPages().filter((p) => p.lessonId === id);
  return (
    <LearnerShell title={`${lesson.code} · ${lesson.title}`} tab="home" back="/learn">
      <div className="space-y-4 p-4">
        <p className="text-sm text-slate-600">{lesson.summary}</p>
        {pages.map((p) => (
          <article key={p.id} id={p.id} className="scroll-mt-4 rounded-2xl border border-slate-200 p-4 target:border-brand-400 target:ring-4 target:ring-brand-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {lesson.code} · page {p.page}
            </p>
            <h2 className="mt-0.5 font-bold">{p.title}</h2>
            <div className="mt-2 space-y-2 text-[14px] leading-relaxed text-slate-700">
              {p.body.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1 text-[11px] text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" /> Approved by {p.reviewedBy} · {p.reviewedAt}
            </p>
          </article>
        ))}
      </div>
    </LearnerShell>
  );
}
