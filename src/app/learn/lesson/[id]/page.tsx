import { ArrowLeft, ArrowRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { lessonById, lessons } from "@/content/lessons";
import { requireRole } from "@/lib/session";
import { approvedPages } from "@/lib/store";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: lessonById((await params).id)?.title };
}

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("learner");
  const { id } = await params;
  const lesson = lessonById(id);
  if (!lesson) notFound();
  const pages = approvedPages().filter((p) => p.lessonId === id);
  const after = lessons[lessons.indexOf(lesson) + 1];
  return (
    <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <nav aria-label="On this page" className="card pad lg:sticky lg:top-22">
        <Link href="/learn/pages" className="link inline-flex items-center gap-1.5 text-sm">
          <ArrowLeft size={15} aria-hidden="true" /> All lessons
        </Link>
        <h1 className="mt-3 !text-xl">{lesson.title}</h1>
        <ul className="-mx-3 mt-3">
          {pages.map((p, i) => (
            <li key={p.id}>
              <a href={`#${p.id}`} className="row-hover flex min-h-11 items-center gap-3 rounded px-3 py-1.5 font-medium">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-soft text-xs font-bold text-accent-ink">{i + 1}</span>
                {p.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid gap-4 md:gap-5">
        {pages.length === 0 && <p className="card pad text-mute">No approved pages yet.</p>}
        {pages.map((p) => (
          <article key={p.id} id={p.id} className="card pad scroll-mt-22 target:border-accent target:shadow-[0_0_0_1px_#c2410c] md:!px-9 md:!py-7">
            <h2 className="text-xl">{p.title}</h2>
            <div className="mt-3 grid max-w-[68ch] gap-3 text-md leading-[1.65]">
              {p.body.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-mute">
              <span className="badge good">
                <BadgeCheck size={14} aria-hidden="true" /> Approved
              </span>
              Page {p.id}, {p.reviewedBy}, {p.reviewedAt}
            </p>
          </article>
        ))}
        {after && (
          <Link href={`/learn/lesson/${after.id}`} className="btn btn-go w-fit px-6">
            Next: {after.title} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
