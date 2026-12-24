"use client";
import { ArrowRight, CalendarDays, ChevronRight, Droplets, KeyRound, ListChecks, MessageCircleReply, Wrench, Zap } from "lucide-react";
import Link from "next/link";
import { SKILLS, skillById, type SkillId } from "@/content/skills";
import type { Estimate, State } from "@/lib/mastery";
import { nextSkills } from "@/lib/practice";
import { ClockTime, day, STATE_COLOUR, STATE_WORD, StateBadge, StateMark, STATES } from "./bits";
import { Ring } from "./charts";
import { useLearner } from "./learner";
import { startOf } from "./tasks";
import { CardHead, PageHead } from "./ui";

interface Reply {
  id: string;
  question: string;
  answer: string;
  by: string;
}
interface Permit {
  id: string;
  name: string;
  issuedBy: string;
  expiresAt: string;
}

export function Today({ replies, permits }: { replies: Reply[]; permits: Permit[] }) {
  const { est, tasks, session, now, me } = useLearner();
  const next = nextSkills(est, session?.blocks.flatMap((b) => b.skill ?? []));
  const [first, ...rest] = next;
  const active = permits.filter((p) => Date.parse(p.expiresAt) > now);
  const news = active.length + replies.length > 0;
  const count = (state: State) => SKILLS.filter((s) => est[s.id].state === state).length;
  const slices = STATES.map((s) => ({ value: count(s), colour: STATE_COLOUR[s], label: STATE_WORD[s] }));
  return (
    <>
      <PageHead title={`Hi ${me.name.split(" ")[0]}`} />
      <div className="grid gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_340px]">
        <section className="card-hero pad flex min-h-52 flex-col" aria-label="Next">
          <p className="badge w-fit !bg-white/10 !text-white">{first ? first.why : "All caught up"}</p>
          <h2 className="mt-3.5 text-2xl">{first ? skillById(first.skill)!.name : "Nothing due"}</h2>
          {first && <p className="mt-1 flex items-center gap-1.5 text-base">{skillById(first.skill)!.handsOn ? <Wrench size={15} aria-hidden="true" /> : <ListChecks size={15} aria-hidden="true" />}{skillById(first.skill)!.handsOn ? "At the bench" : "Questions"}</p>}
          <Link href={first ? startOf(first.skill, tasks) : "/learn/practice/questions"} className="btn btn-white mt-auto min-h-12 w-fit px-6 text-md">
            {first ? "Start" : "Practise anyway"} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
        <section className="card pad" aria-label="Up next">
          <CardHead icon={<ListChecks size={13} />} title="Up next" />
          <ul className="-mx-3 mt-2">
            {rest.slice(0, 3).map((n) => (
              <li key={n.skill}>
                <Link href={startOf(n.skill, tasks)} className="row-hover flex min-h-14 items-center gap-3 rounded px-3 py-2">
                  <StateMark state={est[n.skill].state} size={34} title="" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{skillById(n.skill)!.name}</span>
                    <span className="block text-sm text-mute">{n.why}</span>
                  </span>
                  <ChevronRight size={17} className="text-mute" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {rest.length === 0 && <li className="px-3 py-6 text-mute">Nothing else waiting</li>}
          </ul>
        </section>
        <section className="card pad flex items-center gap-6 lg:max-xl:col-span-2 xl:flex-col xl:justify-center xl:gap-4" aria-label="Your readiness">
          <Ring size={132} width={14} slices={slices} label={`${count("ready")} of ${SKILLS.length} skills ready`}>
            <p className="text-2xl font-semibold tracking-[-0.04em]">{count("ready")}</p>
            <p className="text-xs text-mute">of {SKILLS.length} ready</p>
          </Ring>
          <ul className="flex flex-wrap gap-1.5 xl:justify-center">
            {(["due", "learning", "new"] as const)
              .filter((s) => count(s) > 0)
              .map((s) => (
                <li key={s}>
                  <StateBadge state={s}>
                    {count(s)} {STATE_WORD[s].toLowerCase()}
                  </StateBadge>
                </li>
              ))}
          </ul>
        </section>
      </div>

      {(news || session) && (
        <div className={`grid items-start gap-4 md:gap-5 ${news && session ? "lg:grid-cols-2" : ""}`}>
          {session && (
            <section className="card pad">
              <CardHead icon={<CalendarDays size={13} />} title={`In the shop, ${day(session.heldOn)}`} />
              <ol className={`mt-4 grid gap-2 ${news ? "" : "md:grid-flow-col md:auto-cols-fr"}`}>
                {session.blocks.map((b, i) => (
                  <li key={i} className="well flex items-center gap-3 px-3.5 py-2.5">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${b.skill ? "bg-(image:--brand-text) text-white" : "bg-[#f1eae2] text-mute"}`}>{i + 1}</span>
                    <span className={b.skill ? "font-semibold" : "text-mute"}>{b.name}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <div className="grid gap-4 empty:hidden md:gap-5">
            {active.map((p) => (
                <section key={p.id} className="card pad flex items-center gap-4">
                  <span className="tile !bg-good-soft !text-good">
                    <KeyRound size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-md">{p.name}</h2>
                    <p className="text-mute">
                      With {p.issuedBy}, until <ClockTime iso={p.expiresAt} />. Not without them.
                    </p>
                  </div>
                </section>
              ))}
            {replies.map((r) => (
              <section key={r.id} className="card pad flex items-start gap-4">
                <span className="tile">
                  <MessageCircleReply size={19} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-mute">{r.question}</p>
                  <p className="mt-0.5 font-semibold">{r.answer}</p>
                  <p className="mt-0.5 text-sm text-mute">{r.by}</p>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      <section className="grid items-start gap-4 md:gap-5 lg:grid-cols-2" aria-label="Your skills">
        <Ladder trade="electrical" title="Electrical" />
        <Ladder trade="plumbing" title="Plumbing" />
      </section>
    </>
  );
}

function Ladder({ trade, title }: { trade: "electrical" | "plumbing"; title: string }) {
  const { est, tasks } = useLearner();
  const skills = SKILLS.filter((s) => s.trade === trade);
  const ready = skills.filter((s) => est[s.id].state === "ready").length;
  return (
    <div className="card pad">
      <CardHead icon={trade === "electrical" ? <Zap size={13} /> : <Droplets size={13} />} title={title}>
        <span className="text-sm text-mute tabular-nums">
          {ready} of {skills.length}
        </span>
      </CardHead>
      <ol className="-mx-3 mt-3">
        {skills.map((s, i) => {
          const e = est[s.id];
          const inner = (
            <>
              <span className="relative flex flex-col items-center self-stretch pt-2">
                {i > 0 && <span className="absolute top-0 h-2 w-0.5 bg-edge" />}
                <StateMark state={e.state} size={36} />
                {i < skills.length - 1 && <span className="w-0.5 flex-1 bg-edge" />}
              </span>
              <span className="min-w-0 flex-1 py-2">
                <span className={`block font-semibold ${e.state === "locked" ? "text-mute" : ""}`}>{s.name}</span>
                <span className="block text-sm text-mute">{status(e)}</span>
              </span>
              {e.state !== "locked" && <ChevronRight size={17} className="self-center text-mute" aria-hidden="true" />}
            </>
          );
          return (
            <li key={s.id}>
              {e.state === "locked" ? (
                <div className="flex min-h-14 gap-3.5 px-3">{inner}</div>
              ) : (
                <Link href={startOf(s.id, tasks)} className="row-hover flex min-h-14 gap-3.5 rounded px-3">
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function status(e: Estimate): string {
  if (e.state === "locked") return `Needs ${e.blockedBy.map((b: SkillId) => skillById(b)!.short.toLowerCase()).join(" and ")}`;
  if (e.state === "ready") return `Ready until ${day(e.dueAt!)}`;
  if (e.state === "learning" && e.lastMissed) return "Missed last time";
  return STATE_WORD[e.state];
}
