"use client";
import { ClipboardCheck, Droplets, Grid3x3, KeyRound, Lock, Play, ShieldCheck, Zap } from "lucide-react";
import { useRef, useState } from "react";
import type { SkillId } from "@/content/skills";
import { skillById } from "@/content/skills";
import { READY, type State } from "@/lib/mastery";
import type { Permit, PermitTask, Requirement } from "@/lib/permits";
import { ago, ClockTime, day, STATE_WORD, StateBadge, StateMark } from "./bits";
import { AreaChart } from "./charts";
import { RecordedReplay } from "./replay";
import { Alert, Avatar, CardHead } from "./ui";
import { useSend } from "./use-send";

interface CellData {
  state: State;
  dueAt?: string;
  blockedBy: SkillId[];
  line: { t: number; p: number }[]; // the estimate over time
  trail: { id: string; at: string; correct: boolean; detail: string; by?: string; assisted: boolean; steps: boolean }[];
}
export interface BoardLearner {
  id: string;
  name: string;
  skills: Record<SkillId, CellData>;
  permits: Pick<Permit, "id" | "task" | "name" | "state" | "why" | "issuedBy" | "expiresAt">[];
  requirements: Record<string, Requirement[]>;
}
export interface Column {
  id: SkillId;
  trade: string;
  name: string;
  short: string;
}
export interface Cell {
  learner: string;
  skill: SkillId;
}

export function SkillBoard({ learners, skills, tasks, me, now, at, setAt }: { learners: BoardLearner[]; skills: Column[]; tasks: PermitTask[]; me: string; now: number; at: Cell; setAt: (c: Cell) => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const who = learners.find((l) => l.id === at.learner)!;

  function pick(learner: string, skill: SkillId) {
    setAt({ learner, skill });
    if (matchMedia("(max-width: 1279px)").matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start" }));
  }
  /** Arrow keys walk the grid, like a spreadsheet. */
  function walk(e: React.KeyboardEvent, row: number, col: number) {
    const to = { ArrowRight: [row, col + 1], ArrowLeft: [row, col - 1], ArrowDown: [row + 1, col], ArrowUp: [row - 1, col] }[e.key];
    if (!to || !learners[to[0]] || !skills[to[1]]) return;
    e.preventDefault();
    setAt({ learner: learners[to[0]].id, skill: skills[to[1]].id });
    document.getElementById(`cell-${to[0]}-${to[1]}`)?.focus();
  }
  const trades = [...new Set(skills.map((s) => s.trade))];
  const edge = (i: number) => i > 0 && skills[i - 1].trade !== skills[i].trade;

  return (
    <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
      <section className="card overflow-hidden xl:sticky xl:top-22" aria-label="Board">
        <div className="pad border-b border-line !py-4">
          <CardHead icon={<Grid3x3 size={13} />} title="Skills by learner">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
              {(["ready", "due", "learning", "new", "locked"] as const).map((s) => (
                <li key={s} className="flex items-center gap-1.5">
                  <StateMark state={s} size={18} title="" /> {STATE_WORD[s]}
                </li>
              ))}
            </ul>
          </CardHead>
        </div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Skills by learner">
          <table className="w-full min-w-[820px] table-fixed border-collapse md:min-w-0">
            <thead>
              <tr>
                <td className="sticky left-0 z-10 w-[112px] bg-white md:w-[176px]" />
                {trades.map((t, i) => (
                  <th key={t} scope="colgroup" colSpan={skills.filter((s) => s.trade === t).length} className={`px-2 pb-1 pt-3.5 text-left text-sm font-semibold ${i ? "border-l border-line" : ""}`}>
                    <span className="flex items-center gap-1.5">
                      {t === "electrical" ? <Zap size={14} className="text-accent" aria-hidden="true" /> : <Droplets size={14} className="text-accent" aria-hidden="true" />}
                      {t === "electrical" ? "Electrical" : "Plumbing"}
                    </span>
                  </th>
                ))}
              </tr>
              <tr className="border-b border-line">
                <td className="sticky left-0 z-10 bg-white" />
                {skills.map((s, i) => (
                  <th key={s.id} scope="col" className={`h-11 px-0.5 pb-2 align-bottom text-xs font-medium leading-[14px] tracking-[-0.02em] ${edge(i) ? "border-l border-line" : ""} ${at.skill === s.id ? "text-ink" : "text-mute"}`}>
                    {s.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {learners.map((l, row) => (
                <tr key={l.id} className={`border-b border-line ${at.learner === l.id ? "bg-soft/60" : ""}`}>
                  <th scope="row" className={`sticky left-0 z-10 pl-3 pr-1 text-left md:pl-5 ${at.learner === l.id ? "bg-[#fef6f0]" : "bg-white"}`}>
                    <span className="flex items-center gap-2.5">
                      <span className="hidden md:block">
                        <Avatar name={l.name} small />
                      </span>
                      <span className="truncate font-semibold">
                        <span className="md:hidden">{l.name.split(" ")[0]}</span>
                        <span className="hidden md:inline">{l.name}</span>
                      </span>
                      {l.permits.some((p) => p.state === "active") && (
                        <span role="img" aria-label="Has a permit" className="ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full bg-good-soft text-good">
                          <KeyRound size={11} strokeWidth={2.6} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                  </th>
                  {skills.map((s, col) => {
                    const on = at.learner === l.id && at.skill === s.id;
                    return (
                      <td key={s.id} className={`p-0.5 ${edge(col) ? "border-l border-line" : ""}`}>
                        <button
                          id={`cell-${row}-${col}`}
                          tabIndex={on ? 0 : -1}
                          aria-pressed={on}
                          aria-label={`${l.name}, ${s.name}: ${STATE_WORD[l.skills[s.id].state]}`}
                          onClick={() => pick(l.id, s.id)}
                          onKeyDown={(e) => walk(e, row, col)}
                          className={`mx-auto grid h-11 w-11 max-w-full place-items-center rounded-[13px] transition-colors ${on ? "bg-white shadow-[0_0_0_2px_#c2410c]" : "hover:bg-[#f4ece4]"}`}
                        >
                          <StateMark state={l.skills[s.id].state} size={30} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="sticky left-0 z-10 bg-white py-3 pl-3 text-left text-sm font-medium text-mute md:pl-5">
                  Ready
                </th>
                {skills.map((s, i) => {
                  const n = learners.filter((l) => l.skills[s.id].state === "ready").length;
                  return (
                    <td key={s.id} className={`px-2 py-3 text-center text-xs font-semibold tabular-nums ${edge(i) ? "border-l border-line" : ""}`}>
                      {n}
                      <span className="bar mt-1 !h-1">
                        <i style={{ width: `${(n / learners.length) * 100}%` }} />
                      </span>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
      <div ref={panel} className="grid scroll-mt-22 items-start gap-4 md:max-xl:grid-cols-2 md:gap-5">
        <SkillPanel key={`${who.id}${at.skill}`} who={who} skill={at.skill} me={me} now={now} />
        <Permits key={who.id} who={who} tasks={tasks} />
      </div>
    </div>
  );
}

export const worst = (l: BoardLearner, skills: Column[]) => (skills.find((s) => l.skills[s.id].state === "due") ?? skills.find((s) => l.skills[s.id].state === "learning") ?? skills[0]).id;

function SkillPanel({ who, skill, me, now }: { who: BoardLearner; skill: SkillId; me: string; now: number }) {
  const { send, busy, error } = useSend();
  const [seen, setSeen] = useState("");
  const [replay, setReplay] = useState<string | null>(null);
  const cell = who.skills[skill];
  const note = cell.state === "ready" ? `Ready until ${day(cell.dueAt!)}` : cell.state === "locked" ? `Needs ${cell.blockedBy.map((b) => skillById(b)!.short.toLowerCase()).join(" and ")}` : STATE_WORD[cell.state];

  async function record(passed: boolean) {
    if (await send("/api/shop-checks", { id: crypto.randomUUID(), learner: who.id, skill, passed, seen })) setSeen("");
  }
  const line = (t: CellData["trail"][number]) => (
    <li key={t.id} className="flex items-start gap-3 py-2.5">
      <span className={`badge ${t.correct ? "good" : "bad"}`}>{t.correct ? "Right" : "Miss"}</span>
      <span className="min-w-0 flex-1">
        {t.detail}
        <span className="block text-sm text-mute">
          {t.by ? `${t.by} in the shop, ` : ""}
          {ago(t.at, now)}
          {t.assisted ? ", with a hint" : ""}
        </span>
        {t.steps && (
          <button onClick={() => setReplay(t.id)} className="link mt-0.5 inline-flex min-h-7 items-center gap-1.5 text-sm" aria-label={`Replay: ${t.detail}`}>
            <Play size={13} aria-hidden="true" /> Replay
          </button>
        )}
      </span>
      {t.by === me && now - Date.parse(t.at) < 86_400_000 && (
        <button disabled={busy} onClick={() => send(`/api/shop-checks/${t.id}`, {}, "DELETE")} className="link shrink-0 text-sm">
          Undo
        </button>
      )}
    </li>
  );
  return (
    <section className="card pad" aria-live="polite" aria-label="Selected skill">
      <div className="flex items-center gap-3">
        <Avatar name={who.name} />
        <div className="min-w-0">
          <p className="text-sm text-mute">{who.name}</p>
          <h2 className="text-md leading-snug">{skillById(skill)!.name}</h2>
        </div>
      </div>
      <p className="mt-3">
        <StateBadge state={cell.state}>{note}</StateBadge>
      </p>
      {cell.line.length > 0 && (
        <div className="mt-5">
          <AreaChart
            label={`How sure we are that ${who.name} has this skill`}
            points={cell.line.map((d, i) => ({ x: d.t, y: d.p, label: `${Math.round(d.p * 100)}%, ${i === cell.line.length - 1 ? "today" : day(new Date(d.t).toISOString())}` }))}
            min={0}
            max={1}
            ticks={[0, 0.5, 1].map((y) => ({ y, text: `${y * 100}` }))}
            line={{ y: READY, text: "Ready" }}
            ends={[day(new Date(cell.line[0].t).toISOString()), "Today"]}
            curved={false}
            height={112}
          />
        </div>
      )}
      {cell.trail.length > 0 && <ol className="mt-3 divide-y divide-line">{cell.trail.slice(0, 3).map(line)}</ol>}
      {cell.trail.length > 3 && (
        <details className="border-t border-line pt-1">
          <summary className="w-fit cursor-pointer rounded-sm py-1.5 text-sm font-semibold text-accent-ink">{cell.trail.length - 3} earlier</summary>
          <ol className="divide-y divide-line">{cell.trail.slice(3).map(line)}</ol>
        </details>
      )}
      {replay && <RecordedReplay id={replay} now={now} onClose={() => setReplay(null)} />}
      <label className="mt-4 grid gap-1.5 font-semibold">
        Seen in the shop
        <textarea value={seen} onChange={(e) => setSeen(e.target.value)} rows={2} maxLength={300} placeholder="What did they do?" className="field font-normal" />
      </label>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button disabled={busy || seen.trim().length < 3} onClick={() => record(true)} className="btn btn-go">
          <ClipboardCheck size={16} aria-hidden="true" /> Passed
        </button>
        <button disabled={busy || seen.trim().length < 3} onClick={() => record(false)} className="btn">
          Not yet
        </button>
      </div>
    </section>
  );
}

function Permits({ who, tasks }: { who: BoardLearner; tasks: PermitTask[] }) {
  return (
    <section className="card pad" aria-label="Permits">
      <CardHead icon={<KeyRound size={13} />} title="Permits" />
      <div className="mt-1 divide-y divide-line">
        {tasks.map((t) => (
          <PermitRow key={t.id} who={who} task={t} />
        ))}
      </div>
    </section>
  );
}

function PermitRow({ who, task }: { who: BoardLearner; task: PermitTask }) {
  const { send, busy, error } = useSend();
  const [ticked, setTicked] = useState<string[]>([]);
  const [hours, setHours] = useState(1);
  const last = who.permits.find((p) => p.task === task.id);
  const reqs = who.requirements[task.id];
  const can = reqs.every((r) => r.met);
  const active = last?.state === "active";
  return (
    <div className="py-3.5 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base">{task.name}</h3>
          <p className="text-sm text-mute">
            {active ? (
              <>
                {last.issuedBy}, until <ClockTime iso={last.expiresAt} />
              </>
            ) : last?.state === "suspended" ? (
              <span className="font-semibold text-bad">Permit suspended. {last.why}</span>
            ) : last ? (
              last.state === "expired" ? "Last permit ran out" : last.why
            ) : (
              "Supervised, no permit"
            )}
          </p>
        </div>
        {active ? (
          <button disabled={busy} onClick={() => send(`/api/permits/${last.id}`, {}, "DELETE")} className="btn btn-small">
            End
          </button>
        ) : (
          <span className={`badge tabular-nums ${can ? "good" : ""}`}>
            {can ? <ShieldCheck size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
            {reqs.filter((r) => r.met).length}/{reqs.length}
          </span>
        )}
      </div>
      {!active && (
        <details className="mt-1.5" open={can || undefined}>
          <summary className="w-fit cursor-pointer rounded-sm py-1 text-sm font-semibold text-accent-ink">{can ? "Everything is in place" : `${reqs.filter((r) => !r.met).length} of ${reqs.length} still missing`}</summary>
          <ul className="mt-1.5 grid gap-2">
            {reqs.map((r) => (
              <li key={r.text} className="flex items-start justify-between gap-3 text-sm">
                <span className={r.met ? "text-mute" : "font-semibold"}>{r.text}</span>
                <span className={`shrink-0 text-right font-medium ${r.met ? "text-good" : "text-bad"}`}>{r.detail}</span>
              </li>
            ))}
          </ul>
          {can && (
            <form
              className="well mt-4 p-3.5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await send("/api/permits", { learner: who.id, task: task.id, hours, checklist: ticked })) setTicked([]);
              }}
            >
              {task.checklist.map((c) => (
                <label key={c} className="flex min-h-10 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={ticked.includes(c)} onChange={(e) => setTicked(e.target.checked ? [...ticked, c] : ticked.filter((x) => x !== c))} />
                  {c}
                </label>
              ))}
              <div className="mt-2 flex items-center gap-2">
                <button disabled={busy || ticked.length < task.checklist.length} className="btn btn-go flex-1">
                  Give permit
                </button>
                <label>
                  <span className="sr-only">Length</span>
                  <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className="field w-auto">
                    {Array.from({ length: task.maxHours }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>
                        {h} {h === 1 ? "hour" : "hours"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </form>
          )}
        </details>
      )}
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
    </div>
  );
}
