import Link from "next/link";
import { lessons } from "@/content/lessons";
import { requireRole } from "@/lib/session";
import { approvedPages } from "@/lib/store";

export const metadata = { title: "Lessons" };

export default async function Lessons() {
  await requireRole("learner");
  const pages = approvedPages();
  return (
    <div className="grid items-start gap-2 md:grid-cols-2 md:gap-3">
      <h1 className="sr-only">Lessons</h1>
      {(["electrical", "plumbing"] as const).map((trade) => (
        <section key={trade} className="sheet p-5 md:p-7">
          <h2 className="sign text-xl">{trade === "electrical" ? "Electrical" : "Plumbing"}</h2>
          {lessons
            .filter((l) => l.trade === trade)
            .map((l) => (
              <div key={l.id} className="mt-5">
                <h3 className="text-base font-semibold">
                  <Link href={`/learn/lesson/${l.id}`} className="hover:underline">
                    {l.title}
                  </Link>
                </h3>
                <ul className="mt-1">
                  {pages
                    .filter((p) => p.lessonId === l.id)
                    .map((p) => (
                      <li key={p.id}>
                        <Link href={`/learn/lesson/${l.id}#${p.id}`} className="link inline-block py-1">
                          {p.title}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
        </section>
      ))}
    </div>
  );
}
