"use client";
import { ArrowRight, ChevronDown, ChevronsUpDown, CircleCheck, Sparkles, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { SKILLS, type SkillId } from "@/content/skills";
import type { Estimates } from "@/lib/mastery";
import { checkPlan, FIRST_SETUP, planSession, stationFor, STATIONS, type Plan, type Setup } from "@/lib/planner";
import type { ShopSession } from "@/lib/sessions";
import { day } from "./bits";
import { Avatar, CardHead, PageHead } from "./ui";
import { useSend } from "./use-send";

const OUT = "out";

export function SessionPlanner({ cohort, names, published, firstDay, today }: { cohort: Record<string, Estimates>; names: Record<string, string>; published: ShopSession | null; firstDay: string; today: string }) {
  const [heldOn, setHeldOn] = useState(published?.heldOn ?? firstDay);
  const [setup, setSetup] = useState<Setup>(published?.setup ?? FIRST_SETUP);
  const [edited, setEdited] = useState<Plan | null>(published?.plan ?? null);
  const { send, busy, error } = useSend();
  const suggested = useMemo(() => planSession(cohort, setup), [cohort, setup]);
  const plan = edited ?? suggested;
  const check = useMemo(() => checkPlan(plan, cohort, setup, (id) => names[id]), [plan, cohort, setup, names]);
  const live = published && published.heldOn === heldOn && JSON.stringify([published.plan, published.setup]) === JSON.stringify([plan, setup]);

  const moving = published !== null && published.heldOn !== heldOn;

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

  const everyone = Object.keys(names).length;
  const all = (everyone - setup.absent.length) * SKILLS.length || 1;
  return (
    <>
      <PageHead title="Session" note={live ? undefined : moving ? `Published for ${day(published.heldOn)}` : edited ? "Your changes, not published yet" : "Suggested from who needs what"}>
        {live && (
          <span className="badge good !h-8 !px-3.5 !text-sm">
            <CircleCheck size={15} aria-hidden="true" /> Published for {day(published.heldOn)}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {edited && !live && (
            <button onClick={() => setEdited(null)} className="btn">
              <Sparkles size={16} aria-hidden="true" /> Suggest again
            </button>
          )}
          {live ? (
            <button disabled={busy} onClick={() => send(`/api/shop-sessions/${published.id}`, {}, "DELETE")} className="btn">
              Cancel session
            </button>
          ) : (
            <button
              disabled={busy || check.problems.length > 0}
              onClick={() => send("/api/shop-sessions", { heldOn, setup, plan, replaces: published && !moving ? published.id : null, ...(moving && { moves: published.id }) })}
              className="btn btn-go px-7"
            >
              {moving ? "Move session" : "Publish"}
            </button>
          )}
        </div>
      </PageHead>
      {(error || check.problems.length > 0) && (
        <div role="alert" className="grid gap-1 rounded bg-bad-soft px-4 py-3 font-semibold text-bad">
          {[...(error ? [error] : []), ...check.problems].map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
      <div className="grid items-stretch gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card pad relative z-10 flex flex-wrap content-center items-end gap-x-7 gap-y-5" aria-label="Setup">
          <label className="grid gap-1.5 text-sm font-semibold">
            Day
            <input type="date" value={heldOn} min={today} onChange={(e) => e.target.value && setHeldOn(e.target.value)} className="field w-auto !py-2 font-normal" />
          </label>
          <Steps label="Blocks" value={setup.blocks} options={[2, 3, 4]} onChange={(blocks) => change({ blocks })} />
          <Steps label="Instructors" value={setup.instructors} options={[1, 2, 3]} onChange={(instructors) => change({ instructors })} />
          <details className="relative">
            <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <Users size={16} aria-hidden="true" />
              {everyone - setup.absent.length} of {everyone} coming
              <ChevronDown size={15} className="text-mute" aria-hidden="true" />
            </summary>
            <fieldset className="absolute left-0 z-20 mt-2 grid max-h-80 w-64 overflow-y-auto rounded border border-line bg-white p-2 shadow-pop">
              <legend className="sr-only">Who is coming</legend>
              {Object.entries(names).map(([id, name]) => (
                <label key={id} className="row-hover flex min-h-10 cursor-pointer items-center gap-3 rounded-sm px-2 font-medium">
                  <input type="checkbox" checked={!setup.absent.includes(id)} onChange={(e) => change({ absent: e.target.checked ? setup.absent.filter((x) => x !== id) : [...setup.absent, id].sort() })} />
                  {name}
                </label>
              ))}
            </fieldset>
          </details>
        </section>
        <section className="card-hero pad" role="status" aria-label="Expected result">
          <p className="text-sm font-medium">Skills ready, expected</p>
          <p className="mt-1 flex items-center gap-2.5 text-3xl font-semibold tracking-[-0.04em]">
            {check.ready.before} <ArrowRight size={22} aria-label="to" /> {check.ready.after}
          </p>
          <span className="relative mt-3 block h-2 overflow-hidden rounded-full bg-white/25">
            <i className="absolute inset-y-0 left-0 rounded-full bg-white/50 transition-[width]" style={{ width: `${(check.ready.after / all) * 100}%` }} />
            <i className="absolute inset-y-0 left-0 rounded-full bg-white transition-[width]" style={{ width: `${(check.ready.before / all) * 100}%` }} />
          </span>
        </section>
      </div>
      <div className={`grid items-start gap-4 md:gap-5 ${plan.blocks.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : plan.blocks.length === 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"}`}>
        {plan.blocks.map((block, b) => {
          const idle = check.idle.filter((i) => i.block === b);
          return (
            <section key={b} className="card p-3.5 md:p-4" aria-label={`Block ${b + 1}`}>
              <div className="px-1.5 pt-1">
                <CardHead icon={<span className="text-xs font-bold">{b + 1}</span>} title={`Block ${b + 1}`} note={`${block.length} ${block.length === 1 ? "station" : "stations"}`} />
              </div>
              <div className="mt-3 grid gap-3">
                {block.map((s) => {
                  const st = stationFor(s.skill);
                  return (
                    <div key={s.skill} className="well p-3">
                      <div className="flex items-start justify-between gap-3 px-1">
                        <div className="min-w-0">
                          <h3 className="text-base">{st.name}</h3>
                          {st.staffed && <p className="text-sm text-mute">Instructor there</p>}
                        </div>
                        <span className={`badge tabular-nums ${s.seats.length === st.seats ? "accent" : "!bg-white shadow-[inset_0_0_0_1px_#efe8e0]"}`} aria-label={`${s.seats.length} of ${st.seats} places`}>
                          {s.seats.length}/{st.seats}
                        </span>
                      </div>
                      <ul className="mt-2.5 grid gap-1.5">
                        {s.seats.map((x) => (
                          <Person key={x.learner} name={names[x.learner]} note={x.why} value={s.skill} block={block.map((y) => y.skill)} onMove={(to) => move(b, x.learner, to)} />
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {idle.length > 0 && (
                  <div className="rounded border border-dashed border-edge p-3">
                    <h3 className="px-1 text-base text-mute">Open practice</h3>
                    <ul className="mt-2.5 grid gap-1.5">
                      {idle.map((i) => (
                        <Person key={i.learner} name={names[i.learner]} note={i.why} value={OUT} block={block.map((y) => y.skill)} onMove={(to) => move(b, i.learner, to)} />
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Person({ name, note, value, block, onMove }: { name: string; note: string; value: string; block: SkillId[]; onMove: (to: string) => void }) {
  const others = STATIONS.filter((s) => !block.includes(s.skill));
  return (
    <li className="relative flex min-h-11 items-center gap-2.5 rounded-sm border border-line bg-white py-1 pl-1.5 pr-2.5 transition-colors hover:border-[#f0c4a4] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
      <Avatar name={name} small />
      <span className="min-w-0 flex-1 leading-[17px]">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block truncate text-xs text-mute">{note}</span>
      </span>
      <ChevronsUpDown size={15} className="shrink-0 text-mute" aria-hidden="true" />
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
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="seg">
        {options.map((n) => (
          <button key={n} type="button" aria-pressed={n === value} onClick={() => onChange(n)} className="tabular-nums">
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
