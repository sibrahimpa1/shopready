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
    <div className="mx-auto grid max-w-5xl items-start gap-2 md:gap-3 lg:grid-cols-[260px_1fr]">
      <nav aria-label="On this page" className="sheet p-5 lg:sticky lg:top-3">
        <Link href="/learn/pages" className="link text-sm">
          All lessons
        </Link>
        <ol className="mt-3 grid gap-2">
          {pages.map((p) => (
            <li key={p.id}>
              <a href={`#${p.id}`} className="hover:underline">
                {p.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="sheet p-5 md:p-8">
        <h1 className="sign text-2xl">{lesson.title}</h1>
        {pages.length === 0 && <p className="mt-4 text-mute">No approved pages yet.</p>}
        {pages.map((p) => (
          <article key={p.id} id={p.id} className="mt-7 max-w-[66ch] scroll-mt-4 border-t border-line pt-5 target:border-t-4 target:border-go">
            <h2 className="text-lg font-semibold">{p.title}</h2>
            <div className="mt-2 grid gap-3 text-base leading-[1.6]">
              {p.body.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <p className="mt-3 text-sm text-mute">
              Page {p.id}. Approved by {p.reviewedBy}, {p.reviewedAt}
            </p>
          </article>
        ))}
        {after && (
          <Link href={`/learn/lesson/${after.id}`} className="btn mt-8">
            Next: {after.title}
          </Link>
        )}
      </div>
    </div>
  );
}
