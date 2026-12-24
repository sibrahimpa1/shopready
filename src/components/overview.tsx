"use client";
import { ArrowRight, CalendarDays, FileCheck2, ListChecks, MessageCircleQuestionMark, ShieldAlert, Sparkles, TrendingUp, Zap } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { skillById, type SkillId } from "@/content/skills";
import type { Fix, Health } from "@/lib/health";
import type { PermitTask } from "@/lib/permits";
import { stationFor } from "@/lib/planner";
import { day, STATE_COLOUR, STATE_WORD, STATES } from "./bits";
import { AreaChart, Ring } from "./charts";
import { SkillBoard, worst, type BoardLearner, type Cell, type Column } from "./skill-board";
import { CardHead, PageHead } from "./ui";

export interface Need {
  id: string;
  kind: "question" | "supervised" | "draft" | "page";
  title: string;
  note: string;
  href: string;
}
export interface Upcoming {
  published: boolean;
  heldOn: string;
  blocks: { skill: SkillId; seats: number }[][];
  ready: { before: number; after: number };
}

export function Overview({ learners, skills, tasks, me, now, health, history, upcoming, needs }: { learners: BoardLearner[]; skills: Column[]; tasks: PermitTask[]; me: string; now: number; health: Health; history: { at: string; ready: number }[]; upcoming: Upcoming; needs: Need[] }) {
  const [at, setAt] = useState<Cell>({ learner: learners[0].id, skill: worst(learners[0], skills) });
  const board = useRef<HTMLDivElement>(null);
  const change = history[history.length - 1].ready - history[history.length - 8].ready;
  const low = Math.min(...history.map((h) => h.ready));
  const high = Math.max(...history.map((h) => h.ready));
  const floor = Math.max(0, Math.floor((low - 2) / 5) * 5);
  const top = Math.max(floor + 5, Math.ceil((high + 1) / 5) * 5);

  function show(fix: Fix) {
    setAt({ learner: fix.learners[0], skill: fix.skill });
    board.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return (
    <>
      <PageHead title="Overview" note={`${learners.length} learners, ${health.ready} of ${health.total} skills ready`} />
      <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        <section className="card pad grid items-center gap-x-9 gap-y-6 md:grid-cols-[auto_minmax(0,1fr)]" aria-label="Shop readiness">
          <div className="grid justify-items-center gap-4">
            <Ring size={196} width={20} label={`${health.score}% of skills ready`} slices={STATES.map((s) => ({ value: health.counts[s], colour: STATE_COLOUR[s], label: STATE_WORD[s] }))}>
              <p className="text-3xl font-semibold tracking-[-0.04em]">{health.score}%</p>
              <p className="text-sm text-mute">shop ready</p>
            </Ring>
            <ul className="grid grid-cols-[auto_auto] gap-x-5 gap-y-1.5 text-sm">
              {STATES.map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: s === "ready" ? "#c2410c" : STATE_COLOUR[s] }} />
                  <span className="text-mute">{STATE_WORD[s]}</span>
                  <span className="font-semibold tabular-nums">{health.counts[s]}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0">
            <CardHead icon={<Zap size={13} />} title="Fixes by impact" />
            <ul className="-mx-3 mt-2">
              {health.fixes.slice(0, 5).map((f) => (
                <li key={f.skill}>
                  <button onClick={() => show(f)} className="row-hover grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded px-3 py-2.5 text-left">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{skillById(f.skill)!.name}</span>
                      <span className="block text-sm text-mute">
                        {f.learners.length} {f.learners.length === 1 ? "learner" : "learners"}
                        {f.due > 0 && `, ${f.due} due again`}
                        {f.opens > 0 && `, opens ${f.opens} more`}
                      </span>
                    </span>
                    <span className="badge accent">
                      {f.reach} {f.reach === 1 ? "skill" : "skills"}
                    </span>
                    <span className="bar col-span-2 !h-1.5">
                      <i style={{ width: `${(f.reach / health.fixes[0].reach) * 100}%` }} />
                    </span>
                  </button>
                </li>
              ))}
              {health.fixes.length === 0 && <li className="px-3 py-6 text-mute">Every skill is ready.</li>}
            </ul>
          </div>
        </section>
        <NextUp upcoming={upcoming} />
      </div>

      <div className="grid gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,430px)]">
        <section className="card pad" aria-label="Skills ready over time">
          <CardHead icon={<TrendingUp size={13} />} title="Skills ready" note="14 days">
            <span className="text-xl font-semibold tracking-[-0.03em]">{health.ready}</span>
            <span className={`badge ${change > 0 ? "good" : change < 0 ? "bad" : ""}`}>
              {change > 0 ? "+" : ""}
              {change} this week
            </span>
          </CardHead>
          <div className="mt-6">
            <AreaChart
              label="Skills ready, by day"
              points={history.map((h, i) => ({ x: i, y: h.ready, label: `${h.ready}, ${i === history.length - 1 ? "today" : day(h.at)}` }))}
              min={floor}
              max={top}
              ticks={[floor, (floor + top) / 2, top].filter(Number.isInteger).map((y) => ({ y, text: String(y) }))}
              ends={[day(history[0].at), "Today"]}
              height={172}
            />
          </div>
        </section>
        <Needs needs={needs} />
      </div>

      <div ref={board} className="scroll-mt-22">
        <SkillBoard learners={learners} skills={skills} tasks={tasks} me={me} now={now} at={at} setAt={setAt} />
      </div>
    </>
  );
}

function NextUp({ upcoming: u }: { upcoming: Upcoming }) {
  return (
    <section className="card-hero pad flex flex-col" aria-label="Next session">
      <p className="badge w-fit !bg-white/10 !text-white">
        {u.published ? <CalendarDays size={13} aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}
        {u.published ? "Published session" : "Suggested session"}
      </p>
      <h2 className="mt-3.5 text-xl">{day(u.heldOn)}</h2>
      <ol className="mt-3 grid gap-2">
        {u.blocks.map((b, i) => (
          <li key={i} className="flex gap-2.5 text-sm">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/12 text-xs font-bold">{i + 1}</span>
            <span>{b.map((s) => stationFor(s.skill).name.split(",")[0]).join(", ") || "Open practice"}</span>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-5 text-3xl font-semibold tracking-[-0.04em]">
        +{u.ready.after - u.ready.before}
        <span className="ml-2 text-base font-medium tracking-normal">skills ready, expected</span>
      </p>
      <Link href="/instructor/session" className="btn btn-white mt-4 w-fit">
        {u.published ? "Open plan" : "Review plan"} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}

const NEED = {
  question: { icon: MessageCircleQuestionMark, act: "Answer", tone: "accent" },
  supervised: { icon: ShieldAlert, act: "Answer", tone: "bad" },
  draft: { icon: FileCheck2, act: "Review", tone: "warn" },
  page: { icon: FileCheck2, act: "Review", tone: "warn" },
} as const;

function Needs({ needs }: { needs: Need[] }) {
  return (
    <section className="card pad flex flex-col" aria-label="Needs you">
      <CardHead icon={<ListChecks size={13} />} title="Needs you" note={needs.length} />
      {needs.length === 0 ? (
        <p className="my-auto py-8 text-center text-mute">All done</p>
      ) : (
        <ul className="-mr-2 mt-2 max-h-[266px] divide-y divide-line overflow-y-auto pr-2" tabIndex={0} aria-label="Needs you">
          {needs.map((n) => {
            const { icon: Icon, act, tone } = NEED[n.kind];
            return (
              <li key={n.id} className="flex items-center gap-3 py-2.5 last:pb-0">
                <span className={`tile !h-9 !w-9 ${tone === "bad" ? "!bg-bad-soft !text-bad" : tone === "warn" ? "!bg-warn-soft !text-warn" : ""}`}>
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{n.title}</span>
                  <span className="block truncate text-sm text-mute">{n.note}</span>
                </span>
                <Link href={n.href} className="btn btn-small" aria-label={`${act}: ${n.title}`}>
                  {act}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
