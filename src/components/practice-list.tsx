"use client";
import { ArrowRight, CircleHelp, Droplets, Search, Tags, Wrench, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { itemById } from "@/content/items";
import { skillById } from "@/content/skills";
import { questionRound } from "@/lib/practice";
import { ago, StateBadge } from "./bits";
import { useLearner } from "./learner";
import { TASKS } from "./tasks";
import { PageHead } from "./ui";

const ICON: Record<(typeof TASKS)[number]["kind"], LucideIcon> = { label: Tags, loop: Zap, "loop-fault": Search, drain: Wrench, "drain-fault": Droplets };

export function PracticeList() {
  const { est, attempts, items, tasks, now } = useLearner();
  const round = questionRound(est, attempts, items);
  const about = [...new Set(round.map((id) => skillById(itemById(id)!.skill)!.name))].slice(0, 3);
  return (
    <>
      <PageHead title="Practice" />
      <section className="grid auto-rows-fr gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3" aria-label="Bench tasks">
        <div className="card-hero pad flex min-h-60 flex-col">
          <span className="grid h-11 w-11 place-items-center rounded-[13px] bg-white/18">
            <CircleHelp size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl">{round.length} questions</h2>
          <p className="mb-5 mt-1 max-w-[85%] text-sm">{about.join(", ")}</p>
          <Link href="/learn/practice/questions" className="btn btn-white mt-auto w-fit px-6">
            Start <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {TASKS.filter((t) => tasks.includes(t.kind)).map((t) => {
          const e = est[t.skill];
          const Icon = ICON[t.kind];
          const last = attempts.filter((a) => a.skill === t.skill && a.kind !== "item").sort((a, b) => b.at.localeCompare(a.at))[0];
          return (
            <Link key={t.href} href={t.href} className="card pad group flex min-h-48 flex-col transition-[box-shadow,border-color] hover:border-[#f0c4a4] hover:shadow-pop">
              <span className="flex items-start justify-between">
                <span className="tile !h-11 !w-11 !rounded-[13px]">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <StateBadge state={e.state} />
              </span>
              <span className="mt-4 text-lg font-semibold tracking-[-0.02em]">{t.name}</span>
              <span className="mt-1 text-sm text-mute">
                {last ? `${last.detail}, ${ago(last.at, now)}` : e.state === "locked" ? `Needs ${e.blockedBy.map((b) => skillById(b)!.short.toLowerCase()).join(" and ")}` : "Not tried yet"}
              </span>
              <span className="mt-auto flex items-center gap-1.5 pt-4 font-semibold text-accent-ink">
                Open <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>
    </>
  );
}
