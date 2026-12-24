import { ChevronRight, Droplets, Zap } from "lucide-react";
import Link from "next/link";
import { CardHead, PageHead } from "@/components/ui";
import { lessons } from "@/content/lessons";
import { requireRole } from "@/lib/session";
import { approvedPages } from "@/lib/store";

export const metadata = { title: "Lessons" };

export default async function Lessons() {
  await requireRole("learner");
  const pages = approvedPages();
  return (
    <>
      <PageHead title="Lessons" />
      <div className="grid gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
        {lessons.map((l) => {
          const mine = pages.filter((p) => p.lessonId === l.id);
          return (
            <section key={l.id} className="card pad">
              <CardHead icon={l.trade === "electrical" ? <Zap size={13} /> : <Droplets size={13} />} title={l.trade === "electrical" ? "Electrical" : "Plumbing"}>
                <span className="text-sm text-mute">
                  {mine.length} {mine.length === 1 ? "page" : "pages"}
                </span>
              </CardHead>
              <h2 className="mt-4 text-lg">
                <Link href={`/learn/lesson/${l.id}`} className="hover:text-accent-ink">
                  {l.title}
                </Link>
              </h2>
              <ul className="-mx-3 mt-2">
                {mine.map((p, i) => (
                  <li key={p.id}>
                    <Link href={`/learn/lesson/${l.id}#${p.id}`} className="row-hover flex min-h-11 items-center gap-3 rounded px-3 py-1.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-soft text-xs font-bold text-accent-ink">{i + 1}</span>
                      <span className="min-w-0 flex-1 font-medium">{p.title}</span>
                      <ChevronRight size={16} className="text-mute" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
