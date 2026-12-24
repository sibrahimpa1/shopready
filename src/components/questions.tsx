"use client";
import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { itemById } from "@/content/items";
import { skillById, type SkillId } from "@/content/skills";
import type { State } from "@/lib/mastery";
import { questionRound } from "@/lib/practice";
import { PageLink, StateBadge, StateMark } from "./bits";
import { Ring } from "./charts";
import { useLearner } from "./learner";

interface Round {
  items: string[];
  before: Partial<Record<SkillId, State>>;
}

export function Questions() {
  const learner = useLearner();
  const [round, setRound] = useState<Round | null>(null);
  const [at, setAt] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);

  function start() {
    // Read here, not on the server: without signal the saved page has no query of its own.
    const only = skillById(new URLSearchParams(location.search).get("skill") ?? "")?.id;
    const items = questionRound(learner.est, learner.attempts, learner.items, 6, only);
    setRound({ items, before: Object.fromEntries(items.map((id) => [itemById(id)!.skill, learner.est[itemById(id)!.skill].state])) });
    setAt(0);
    setChoice(null);
    setRight(0);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(start, []);
  useEffect(() => {
    if (choice !== null) nextRef.current?.focus();
  }, [choice]);

  const item = round && itemById(round.items[at] ?? "");
  // A fixed order would let people learn "it's the second one".
  const order = useMemo(() => item?.options.map((_, i) => i).sort((a, b) => hash(item.id + a + round!.items.length + at) - hash(item.id + b + round!.items.length + at)) ?? [], [item, round, at]);

  if (!round) return <div className="card mx-auto min-h-96 w-full max-w-2xl" aria-busy="true" />;
  if (!item)
    return (
      <div className="card pad mx-auto w-full max-w-2xl md:!p-9">
        <div className="grid justify-items-center gap-4 text-center">
          {round.items.length > 0 && (
            <Ring size={148} width={15} label={`${right} right`} slices={[{ value: right, colour: "brand", label: "Right" }, { value: round.items.length - right, colour: "#e2d8cd", label: "Missed" }]}>
              <p className="text-3xl font-semibold tracking-[-0.04em]">{Math.round((right / round.items.length) * 100)}%</p>
            </Ring>
          )}
          <h1 className="!text-xl">{round.items.length ? `${right} of ${round.items.length} right` : "No questions right now"}</h1>
        </div>
        <ul className="mt-6 grid gap-2">
          {(Object.keys(round.before) as SkillId[]).map((s) => {
            const now = learner.est[s].state;
            const was = round.before[s]!;
            return (
              <li key={s} className="well flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3">
                <StateMark state={now} size={32} title="" />
                <span className="flex-1 basis-40 font-semibold">{skillById(s)!.name}</span>
                <span className="flex items-center gap-1.5">
                  {now !== was && (
                    <>
                      <StateBadge state={was} />
                      <ArrowRight size={14} className="text-mute" aria-label="to" />
                    </>
                  )}
                  <StateBadge state={now} />
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Link href="/learn" className="btn btn-go min-h-12">
            Done
          </Link>
          <button onClick={start} className="btn min-h-12">
            Another round
          </button>
        </div>
      </div>
    );

  const answered = choice !== null;
  return (
    <div className="card pad mx-auto w-full max-w-2xl md:!p-9">
      <div className="flex items-center gap-4">
        <span className="bar flex-1">
          <i style={{ width: `${((at + (answered ? 1 : 0)) / round.items.length) * 100}%` }} />
        </span>
        <span className="text-sm font-semibold text-mute tabular-nums">
          {at + 1} of {round.items.length}
        </span>
      </div>
      <p className="badge accent mt-6">{skillById(item.skill)!.name}</p>
      <h1 className="mt-3 !text-xl">{item.ask}</h1>
      <div className="mt-6 grid gap-2.5">
        {order.map((i, n) => {
          const mark = !answered ? "" : i === item.answer ? "right" : i === choice ? "wrong" : "rest";
          return (
            <button
              key={i}
              aria-disabled={answered}
              onClick={() => {
                if (answered) return;
                setChoice(i);
                if (learner.submit({ kind: "item", item: item.id, choice: i }).correct) setRight((n) => n + 1);
              }}
              className={`flex min-h-14 items-center gap-3.5 rounded border px-3.5 py-2.5 text-left text-md font-medium transition-colors ${
                mark === "right" ? "border-[#86d3b0] bg-good-soft" : mark === "wrong" ? "border-[#f3a8b7] bg-bad-soft" : mark === "rest" ? "border-line text-mute" : "border-edge hover:border-accent hover:bg-soft"
              }`}
            >
              <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${mark === "right" ? "bg-good text-white" : mark === "wrong" ? "bg-bad text-white" : "bg-[#f4ece4] text-mute"}`}>
                {mark === "right" ? <Check size={16} strokeWidth={3} /> : mark === "wrong" ? <X size={16} strokeWidth={3} /> : "ABCDEF"[n]}
              </span>
              <span className="flex-1">{item.options[i]}</span>
              {mark === "right" && <span className="shrink-0 text-sm font-semibold text-good">Right</span>}
              {mark === "wrong" && <span className="shrink-0 text-sm font-semibold text-bad">Your answer</span>}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {answered && (
          <div className="settle mt-5">
            <div className="well px-4 py-3.5">
              <p>{item.why}</p>
              <p className="mt-2.5">
                <PageLink id={item.page} />
              </p>
            </div>
            <button
              ref={nextRef}
              onClick={() => {
                setAt(at + 1);
                setChoice(null);
              }}
              className="btn btn-go mt-5 min-h-12 w-full text-md sm:w-auto sm:px-10"
            >
              {at + 1 < round.items.length ? "Next" : "Finish"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const hash = (s: string) => [...s].reduce((n, c) => (Math.imul(n, 33) ^ c.charCodeAt(0)) >>> 0, 5381);
