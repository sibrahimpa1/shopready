"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { itemById } from "@/content/items";
import { skillById, type SkillId } from "@/content/skills";
import type { State } from "@/lib/mastery";
import { questionRound } from "@/lib/practice";
import { PageLink, STATE_WORD, StateMark } from "./bits";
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

  if (!round) return <div className="sheet min-h-96" aria-busy="true" />;
  if (!item)
    return (
      <div className="sheet mx-auto max-w-2xl p-5 md:p-8">
        <h1 className="sign text-2xl">{round.items.length ? `${right} of ${round.items.length} right` : "No questions right now"}</h1>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {(Object.keys(round.before) as SkillId[]).map((s) => {
            const now = learner.est[s].state;
            return (
              <li key={s} className="flex items-center gap-3 py-3">
                <StateMark state={now} />
                <span className="flex-1 font-semibold">{skillById(s)!.name}</span>
                <span className="text-sm text-mute">{now === round.before[s] ? STATE_WORD[now] : `${STATE_WORD[round.before[s]!]} → ${STATE_WORD[now]}`}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/learn" className="btn btn-go">
            Done
          </Link>
          <button onClick={start} className="btn">
            Another round
          </button>
        </div>
      </div>
    );

  const answered = choice !== null;
  return (
    <div className="sheet mx-auto max-w-2xl p-5 md:p-8">
      <div className="flex items-center justify-between text-sm text-mute">
        <span>{skillById(item.skill)!.name}</span>
        <span className="tabular-nums">
          {at + 1} of {round.items.length}
        </span>
      </div>
      <h1 className="mt-3 text-lg font-semibold">{item.ask}</h1>
      <div className="mt-5 grid gap-2">
        {order.map((i) => {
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
              className={`flex min-h-12 items-center justify-between gap-3 rounded border-[1.5px] px-4 py-2.5 text-left text-base font-medium ${
                mark === "right" ? "border-ok bg-ok-soft" : mark === "wrong" ? "border-stop bg-stop-soft" : mark === "rest" ? "border-line text-mute" : "border-line hover:border-ink"
              }`}
            >
              {item.options[i]}
              {mark === "right" && <span className="shrink-0 text-sm font-semibold text-ok">Right</span>}
              {mark === "wrong" && <span className="shrink-0 text-sm font-semibold text-stop">Your answer</span>}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {answered && (
          <div className="settle mt-5">
            <p>
              {item.why} <PageLink id={item.page} />
            </p>
            <button
              ref={nextRef}
              onClick={() => {
                setAt(at + 1);
                setChoice(null);
              }}
              className="btn btn-go mt-5 min-h-12 w-full sm:w-auto sm:px-8"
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
