"use client";
import Link from "next/link";
import { SKILLS, skillById, type SkillId } from "@/content/skills";
import type { Estimate } from "@/lib/mastery";
import { nextSkills } from "@/lib/practice";
import { ClockTime, day, STATE_WORD, StateMark } from "./bits";
import { useLearner } from "./learner";
import { startOf } from "./tasks";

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
  const { est, tasks, session, now } = useLearner();
  const next = nextSkills(est, session?.blocks.flatMap((b) => b.skill ?? []));
  const [first, ...rest] = next;
  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[5fr_7fr]">
      <div className="grid gap-2 md:gap-3">
        <section className="sheet p-5 md:p-7" aria-label="Next">
          {first ? (
            <>
              <p className="font-medium text-mute">{first.why}</p>
              <h1 className="sign mt-1 text-2xl">{skillById(first.skill)!.name}</h1>
              <Link href={startOf(first.skill, tasks)} className="btn btn-go mt-5 min-h-12 w-full text-base sm:w-auto sm:px-8">
                Start
              </Link>
            </>
          ) : (
            <>
              <h1 className="sign text-2xl">Nothing due</h1>
              <Link href="/learn/practice/questions" className="btn mt-5">
                Practise anyway
              </Link>
            </>
          )}
          {rest.length > 0 && (
            <ul className="mt-6 border-t border-line">
              {rest.slice(0, 3).map((n) => (
                <li key={n.skill} className="border-b border-line last:border-0">
                  <Link href={startOf(n.skill, tasks)} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:underline">
                    <span className="font-semibold">{skillById(n.skill)!.name}</span>
                    <span className="shrink-0 text-sm text-mute">{n.why}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {permits
          .filter((p) => Date.parse(p.expiresAt) > now)
          .map((p) => (
            <section key={p.id} className="sheet px-5 py-4 md:px-7">
              <h2 className="text-base font-semibold">{p.name}</h2>
              <p>
                With {p.issuedBy}, until <ClockTime iso={p.expiresAt} />. Not without them.
              </p>
            </section>
          ))}
        {session && (
          <section className="sheet px-5 py-4 md:px-7">
            <h2 className="text-base font-semibold">In the shop, {day(session.heldOn)}</h2>
            <ol className="mt-1 divide-y divide-line">
              {session.blocks.map((b, i) => (
                <li key={i} className="flex gap-3 py-2">
                  <span className="w-4 text-mute tabular-nums">{i + 1}</span>
                  <span className={b.skill ? "" : "text-mute"}>{b.name}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {replies.map((r) => (
          <section key={r.id} className="sheet px-5 py-4 md:px-7">
            <p className="text-sm text-mute">{r.question}</p>
            <p className="mt-1 font-medium">{r.answer}</p>
            <p className="mt-1 text-sm text-mute">{r.by}</p>
          </section>
        ))}
      </div>
      <section className="sheet grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2 md:p-7" aria-label="Your skills">
        <Ladder trade="electrical" title="Electrical" />
        <Ladder trade="plumbing" title="Plumbing" />
      </section>
    </div>
  );
}

function Ladder({ trade, title }: { trade: "electrical" | "plumbing"; title: string }) {
  const { est, tasks } = useLearner();
  const skills = SKILLS.filter((s) => s.trade === trade);
  return (
    <div>
      <h2 className="sign mb-3 text-lg">{title}</h2>
      <ol>
        {skills.map((s, i) => {
          const e = est[s.id];
          const inner = (
            <>
              <span className="relative flex flex-col items-center self-stretch pt-3.5">
                {i > 0 && <span className="absolute top-0 h-3.5 w-0.5 bg-line" />}
                <StateMark state={e.state} />
                {i < skills.length - 1 && <span className="mt-0 w-0.5 flex-1 bg-line" />}
              </span>
              <span className="min-w-0 flex-1 py-2.5">
                <span className={`block font-semibold ${e.state === "locked" ? "text-mute" : ""}`}>{s.name}</span>
                <span className="block text-sm text-mute">{status(e)}</span>
              </span>
            </>
          );
          return (
            <li key={s.id}>
              {e.state === "locked" ? (
                <div className="flex gap-3">{inner}</div>
              ) : (
                <Link href={startOf(s.id, tasks)} className="flex gap-3 rounded-sm hover:bg-steel">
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
