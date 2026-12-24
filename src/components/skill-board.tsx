"use client";
import { useRef, useState } from "react";
import type { SkillId } from "@/content/skills";
import { skillById } from "@/content/skills";
import type { State } from "@/lib/mastery";
import type { Permit, PermitTask, Requirement } from "@/lib/permits";
import { ago, ClockTime, day, STATE_WORD, StateMark } from "./bits";
import { useSend } from "./use-send";

interface CellData {
  state: State;
  dueAt?: string;
  blockedBy: SkillId[];
  tries: number;
  trail: { id: string; at: string; correct: boolean; detail: string; by?: string; assisted: boolean }[];
}
export interface BoardLearner {
  id: string;
  name: string;
  skills: Record<SkillId, CellData>;
  permits: Pick<Permit, "id" | "task" | "name" | "state" | "why" | "issuedBy" | "expiresAt">[];
  requirements: Record<string, Requirement[]>;
}
interface Column {
  id: SkillId;
  trade: string;
  name: string;
  short: string;
}

export function SkillBoard({ learners, skills, tasks, me, now }: { learners: BoardLearner[]; skills: Column[]; tasks: PermitTask[]; me: string; now: number }) {
  const [at, setAt] = useState<{ learner: string; skill: SkillId }>({ learner: learners[0].id, skill: worst(learners[0], skills) });
  const panel = useRef<HTMLDivElement>(null);
  const who = learners.find((l) => l.id === at.learner)!;

  function pick(learner: string, skill: SkillId) {
    setAt({ learner, skill });
    if (matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start" }));
  }
  /** Arrow keys walk the grid, like a spreadsheet. */
  function walk(e: React.KeyboardEvent, row: number, col: number) {
    const to = { ArrowRight: [row, col + 1], ArrowLeft: [row, col - 1], ArrowDown: [row + 1, col], ArrowUp: [row - 1, col] }[e.key];
    if (!to || !learners[to[0]] || !skills[to[1]]) return;
    e.preventDefault();
    setAt({ learner: learners[to[0]].id, skill: skills[to[1]].id });
    document.getElementById(`cell-${to[0]}-${to[1]}`)?.focus();
  }

  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(320px,4fr)]">
      <h1 className="sr-only">Board</h1>
      <div className="sheet px-1 pb-3 pt-3 sm:px-5 md:pb-5">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              <th className="w-[92px] sm:w-[150px]" />
              {skills.map((s, i) => (
                <th key={s.id} scope="col" className={`h-24 pb-2 align-bottom font-medium ${i > 0 && skills[i - 1].trade !== s.trade ? "border-l border-line" : ""}`}>
                  <span className="flex justify-center">
                    <span className="rotate-180 text-xs [writing-mode:vertical-rl] sm:text-sm">{s.short}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {learners.map((l, row) => (
              <tr key={l.id} className="border-t border-line">
                <th scope="row" className="truncate pl-1 text-left text-sm font-semibold sm:pl-0 sm:text-[15px]">
                  <span className="sm:hidden">{l.name.split(" ")[0]}</span>
                  <span className="hidden sm:inline">{l.name}</span>
                  {l.permits.some((p) => p.state === "active") && <span className="ml-1.5 text-xs font-medium text-mute">permit</span>}
                </th>
                {skills.map((s, col) => {
                  const on = at.learner === l.id && at.skill === s.id;
                  return (
                    <td key={s.id} className={`p-0 ${col > 0 && skills[col - 1].trade !== s.trade ? "border-l border-line" : ""}`}>
                      <button
                        id={`cell-${row}-${col}`}
                        tabIndex={on ? 0 : -1}
                        aria-pressed={on}
                        aria-label={`${l.name}, ${s.name}: ${STATE_WORD[l.skills[s.id].state]}`}
                        onClick={() => pick(l.id, s.id)}
                        onKeyDown={(e) => walk(e, row, col)}
                        className={`grid h-10 w-full place-items-center ${on ? "bg-go" : "hover:bg-steel"}`}
                      >
                        <StateMark state={l.skills[s.id].state} size={18} />
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink">
              <th scope="row" className="py-2 pl-1 text-left text-sm font-medium text-mute sm:pl-0">
                Ready
              </th>
              {skills.map((s) => (
                <td key={s.id} className="text-center text-sm font-semibold tabular-nums">
                  {learners.filter((l) => l.skills[s.id].state === "ready").length}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 px-1 text-sm text-mute sm:px-0">
          {(["ready", "due", "learning", "new", "locked"] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <StateMark state={s} size={14} title="" /> {STATE_WORD[s]}
            </li>
          ))}
        </ul>
      </div>
      <div ref={panel} className="grid scroll-mt-2 gap-2 md:gap-3">
        <SkillPanel key={`${who.id}${at.skill}`} who={who} skill={at.skill} me={me} now={now} />
        <Permits key={who.id} who={who} tasks={tasks} />
      </div>
    </div>
  );
}

const worst = (l: BoardLearner, skills: Column[]) => (skills.find((s) => l.skills[s.id].state === "due") ?? skills.find((s) => l.skills[s.id].state === "learning") ?? skills[0]).id;

function SkillPanel({ who, skill, me, now }: { who: BoardLearner; skill: SkillId; me: string; now: number }) {
  const { send, busy, error } = useSend();
  const [seen, setSeen] = useState("");
  const cell = who.skills[skill];
  const note = cell.state === "ready" ? `Ready until ${day(cell.dueAt!)}` : cell.state === "locked" ? `Needs ${cell.blockedBy.map((b) => skillById(b)!.short.toLowerCase()).join(" and ")}` : STATE_WORD[cell.state];

  async function record(passed: boolean) {
    if (await send("/api/shop-checks", { id: crypto.randomUUID(), learner: who.id, skill, passed, seen })) setSeen("");
  }
  return (
    <section className="sheet p-5 md:p-6" aria-live="polite">
      <p className="text-mute">{who.name}</p>
      <h2 className="sign text-xl">{skillById(skill)!.name}</h2>
      <p className="mt-1 flex items-center gap-2 font-medium">
        <StateMark state={cell.state} size={16} title="" /> {note}
      </p>
      {cell.trail.length > 0 && (
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {cell.trail.map((t) => (
            <li key={t.id} className="flex items-start gap-3 py-2">
              <span className={`w-12 shrink-0 text-sm font-semibold ${t.correct ? "text-ok" : "text-stop"}`}>{t.correct ? "Right" : "Miss"}</span>
              <span className="min-w-0 flex-1">
                {t.detail}
                <span className="block text-sm text-mute">
                  {t.by ? `${t.by} in the shop, ` : ""}
                  {ago(t.at, now)}
                  {t.assisted ? ", with a hint" : ""}
                </span>
              </span>
              {t.by === me && now - Date.parse(t.at) < 86_400_000 && (
                <button disabled={busy} onClick={() => send(`/api/shop-checks/${t.id}`, {}, "DELETE")} className="link shrink-0 text-sm">
                  Undo
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      <label className="mt-5 grid gap-1.5 font-semibold">
        Seen in the shop
        <textarea value={seen} onChange={(e) => setSeen(e.target.value)} rows={2} maxLength={300} placeholder="What did they do?" className="field font-normal" />
      </label>
      {error && (
        <p role="alert" className="mt-2 font-medium text-stop">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button disabled={busy || seen.trim().length < 3} onClick={() => record(true)} className="btn btn-go">
          Passed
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
    <section className="sheet divide-y divide-line px-5 md:px-6" aria-label="Permits">
      {tasks.map((t) => (
        <PermitRow key={t.id} who={who} task={t} />
      ))}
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
    <div className="py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">{task.name}</h2>
          <p className="text-sm text-mute">
            {active ? (
              <>
                {last.issuedBy}, until <ClockTime iso={last.expiresAt} />
              </>
            ) : last?.state === "suspended" ? (
              <span className="font-semibold text-stop">Permit suspended. {last.why}</span>
            ) : last ? (
              last.state === "expired" ? "Last permit ran out" : last.why
            ) : (
              "Supervised, no permit"
            )}
          </p>
        </div>
        {active && (
          <button disabled={busy} onClick={() => send(`/api/permits/${last.id}`, {}, "DELETE")} className="btn btn-small">
            End
          </button>
        )}
      </div>
      {!active && (
        <details className="mt-1" open={can || undefined}>
          <summary className="cursor-pointer py-1 text-sm font-medium">
            {can ? "Everything is in place" : `${reqs.filter((r) => !r.met).length} of ${reqs.length} still missing`}
          </summary>
          <ul className="mt-1 grid gap-1.5">
            {reqs.map((r) => (
              <li key={r.text} className="flex justify-between gap-3 text-sm">
                <span className={r.met ? "" : "font-semibold"}>{r.text}</span>
                <span className={`shrink-0 text-right ${r.met ? "text-ok" : "text-stop"}`}>{r.detail}</span>
              </li>
            ))}
          </ul>
          {can && (
            <form
              className="mt-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await send("/api/permits", { learner: who.id, task: task.id, hours, checklist: ticked })) setTicked([]);
              }}
            >
              {task.checklist.map((c) => (
                <label key={c} className="flex min-h-10 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={ticked.includes(c)} onChange={(e) => setTicked(e.target.checked ? [...ticked, c] : ticked.filter((x) => x !== c))} className="h-5 w-5 accent-ink" />
                  {c}
                </label>
              ))}
              <div className="mt-2 flex items-center gap-2">
                <button disabled={busy || ticked.length < task.checklist.length} className="btn btn-go">
                  Give permit
                </button>
                <label className="flex items-center gap-2">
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
        <p role="alert" className="mt-2 font-medium text-stop">
          {error}
        </p>
      )}
    </div>
  );
}
