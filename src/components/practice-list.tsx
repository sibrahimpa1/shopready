"use client";
import Link from "next/link";
import { itemById } from "@/content/items";
import { skillById } from "@/content/skills";
import { questionRound } from "@/lib/practice";
import { ago, StateMark } from "./bits";
import { useLearner } from "./learner";
import { TASKS } from "./tasks";

export function PracticeList() {
  const { est, attempts, items, tasks, now } = useLearner();
  const round = questionRound(est, attempts, items);
  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[5fr_7fr]">
      <section className="sheet p-5 md:p-7">
        <h1 className="sign text-2xl">{round.length} questions</h1>
        <p className="mt-1 text-mute">{[...new Set(round.map((id) => skillById(itemById(id)!.skill)!.name))].slice(0, 3).join(", ")}</p>
        <Link href="/learn/practice/questions" className="btn btn-go mt-5 min-h-12 w-full text-base sm:w-auto sm:px-8">
          Start
        </Link>
      </section>
      <section className="sheet px-5 py-2 md:px-7 md:py-3" aria-label="Bench tasks">
        <ul className="divide-y divide-line">
          {TASKS.filter((t) => tasks.includes(t.kind)).map((t) => {
            const e = est[t.skill];
            const last = attempts.filter((a) => a.skill === t.skill && a.kind !== "item").sort((a, b) => b.at.localeCompare(a.at))[0];
            return (
              <li key={t.href}>
                <Link href={t.href} className="flex min-h-16 items-center gap-3 py-3 hover:underline">
                  <StateMark state={e.state} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold">{t.name}</span>
                    <span className="block text-sm text-mute">
                      {last ? `${last.detail}, ${ago(last.at, now)}` : e.state === "locked" ? `Needs ${e.blockedBy.map((b) => skillById(b)!.short.toLowerCase()).join(" and ")}` : "Not tried yet"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
