"use client";
import { useMemo, useState } from "react";
import type { SkillId } from "@/content/skills";
import type { Estimates } from "@/lib/mastery";
import { checkPlan, planSession, stationFor, STATIONS, type Plan, type Setup } from "@/lib/planner";
import type { ShopSession } from "@/lib/sessions";
import { day } from "./bits";
import { useSend } from "./use-send";

const OUT = "out";

export function SessionPlanner({ cohort, names, published, firstDay }: { cohort: Record<string, Estimates>; names: Record<string, string>; published: ShopSession | null; firstDay: string }) {
  const [heldOn, setHeldOn] = useState(published?.heldOn ?? firstDay);
  const [setup, setSetup] = useState<Setup>(published?.setup ?? { blocks: 3, instructors: 1, absent: [] });
  const [edited, setEdited] = useState<Plan | null>(published?.plan ?? null);
  const { send, busy, error } = useSend();
  const suggested = useMemo(() => planSession(cohort, setup), [cohort, setup]);
  const plan = edited ?? suggested;
  const check = useMemo(() => checkPlan(plan, cohort, setup, (id) => names[id]), [plan, cohort, setup, names]);
  const live = published && published.heldOn === heldOn && JSON.stringify([published.plan, published.setup]) === JSON.stringify([plan, setup]);

  function change(patch: Partial<Setup>) {
    setSetup({ ...setup, ...patch });
    setEdited(null);
  }
  function move(block: number, learner: string, to: string) {
    const next = structuredClone(plan);
    const b = next.blocks[block];
    const why = b.flatMap((s) => s.seats).find((x) => x.learner === learner)?.why ?? "Placed by hand";
    for (const s of b) s.seats = s.seats.filter((x) => x.learner !== learner);
    if (to !== OUT) {
      const station = b.find((s) => s.skill === to) ?? (b.push({ skill: to as SkillId, seats: [] }), b[b.length - 1]);
      station.seats.push({ learner, why });
    }
    next.blocks[block] = b.filter((s) => s.seats.length > 0);
    setEdited(next);
  }

  return (
    <div className="grid gap-2 md:gap-3">
      <h1 className="sr-only">Session</h1>
      <section className="sheet flex flex-wrap items-end gap-x-6 gap-y-4 px-5 py-4 md:px-6">
        <label className="grid gap-1 text-sm font-semibold">
          Day
          <input type="date" value={heldOn} min={new Date().toISOString().slice(0, 10)} onChange={(e) => e.target.value && setHeldOn(e.target.value)} className="field w-auto font-normal" />
        </label>
        <Steps label="Blocks" value={setup.blocks} options={[2, 3, 4]} onChange={(blocks) => change({ blocks })} />
        <Steps label="Instructors" value={setup.instructors} options={[1, 2, 3]} onChange={(instructors) => change({ instructors })} />
        <details className="relative">
          <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            {Object.keys(names).length - setup.absent.length} of {Object.keys(names).length} coming
          </summary>
          <fieldset className="sheet absolute left-0 z-20 mt-1 grid max-h-80 w-60 overflow-y-auto p-2 shadow-[0_6px_24px_rgb(23_24_26/0.35)]">
            <legend className="sr-only">Who is coming</legend>
            {Object.entries(names).map(([id, name]) => (
              <label key={id} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-sm px-2 hover:bg-steel">
                <input
                  type="checkbox"
                  checked={!setup.absent.includes(id)}
                  onChange={(e) => change({ absent: e.target.checked ? setup.absent.filter((x) => x !== id) : [...setup.absent, id].sort() })}
                  className="h-5 w-5 accent-ink"
                />
                {name}
              </label>
            ))}
          </fieldset>
        </details>
        <p className="py-2 tabular-nums" role="status">
          Skills ready <span className="font-semibold">{check.ready.before}</span> → <span className="font-semibold">{check.ready.after}</span>
          <span className="text-mute"> expected</span>
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {edited && !live && (
            <button onClick={() => setEdited(null)} className="btn">
              Suggest again
            </button>
          )}
          {live ? (
            <>
              <span className="font-semibold">Published for {day(published.heldOn)}</span>
              <button disabled={busy} onClick={() => send(`/api/shop-sessions/${published.id}`, {}, "DELETE")} className="btn">
                Cancel session
              </button>
            </>
          ) : (
            <button
              disabled={busy || check.problems.length > 0}
              onClick={() => send("/api/shop-sessions", { heldOn, setup, plan, replaces: published?.heldOn === heldOn ? published.id : null })}
              className="btn btn-go px-8"
            >
              Publish
            </button>
          )}
        </div>
        {(error || check.problems.length > 0) && (
          <div role="alert" className="w-full font-medium text-stop">
            {[...(error ? [error] : []), ...check.problems].map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        )}
      </section>
      <div className={`grid items-start gap-2 md:gap-3 ${plan.blocks.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : plan.blocks.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {plan.blocks.map((block, b) => {
          const idle = check.idle.filter((i) => i.block === b);
          return (
            <section key={b} className="sheet px-5 py-4" aria-label={`Block ${b + 1}`}>
              <h2 className="sign text-xl">Block {b + 1}</h2>
              {block.map((s) => {
                const st = stationFor(s.skill);
                return (
                  <div key={s.skill} className="mt-3 border-t-2 border-ink pt-2">
                    <h3 className="font-semibold">{st.name}</h3>
                    <p className="text-sm text-mute">
                      {s.seats.length} of {st.seats} places{st.staffed ? ", instructor there" : ""}
                    </p>
                    <ul className="mt-1">
                      {s.seats.map((x) => (
                        <Person key={x.learner} name={names[x.learner]} note={x.why} value={s.skill} block={block.map((y) => y.skill)} onMove={(to) => move(b, x.learner, to)} />
                      ))}
                    </ul>
                  </div>
                );
              })}
              {idle.length > 0 && (
                <div className="mt-3 border-t border-line pt-2">
                  <h3 className="text-mute">Open practice</h3>
                  <ul className="mt-1">
                    {idle.map((i) => (
                      <Person key={i.learner} name={names[i.learner]} note={i.why} value={OUT} block={block.map((y) => y.skill)} onMove={(to) => move(b, i.learner, to)} />
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Person({ name, note, value, block, onMove }: { name: string; note: string; value: string; block: SkillId[]; onMove: (to: string) => void }) {
  const others = STATIONS.filter((s) => !block.includes(s.skill));
  return (
    <li className="relative flex min-h-9 items-center justify-between gap-2 rounded-sm hover:bg-steel has-focus-visible:outline-3 has-focus-visible:outline-ink">
      <span className="truncate">{name}</span>
      <span className="shrink-0 text-sm text-mute">
        {note}
        <svg viewBox="0 0 10 6" className="ml-1.5 inline h-1.5 w-2.5" aria-hidden="true">
          <path d="M0 0h10L5 6z" fill="currentColor" />
        </svg>
      </span>
      <select aria-label={`Move ${name}`} value={value} onChange={(e) => onMove(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        <optgroup label="Running">
          {block.map((s) => (
            <option key={s} value={s}>
              {stationFor(s).name}
            </option>
          ))}
        </optgroup>
        <option value={OUT}>Open practice</option>
        <optgroup label="Add a station">
          {others.map((s) => (
            <option key={s.skill} value={s.skill}>
              {s.name}
            </option>
          ))}
        </optgroup>
      </select>
    </li>
  );
}

function Steps({ label, value, options, onChange }: { label: string; value: number; options: number[]; onChange: (n: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="flex overflow-hidden rounded border-[1.5px] border-ink">
        {options.map((n) => (
          <button key={n} type="button" aria-pressed={n === value} onClick={() => onChange(n)} className={`min-h-[37px] w-11 font-semibold tabular-nums ${n === value ? "bg-ink text-white" : "hover:bg-steel"}`}>
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
