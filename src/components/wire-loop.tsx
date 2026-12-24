"use client";
import { Cable, Footprints, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { build, gradeLoop, POINT_IDS, POINTS, slip, type Finding, type Point, type Step } from "@/lib/circuit";
import { cap } from "@/lib/paragraphs";
import { PageLink } from "./bits";
import { Bench, Board, Verdict } from "./board";
import { useLearner } from "./learner";
import { OwnReplay } from "./replay";
import { CardHead } from "./ui";

const DRAFT = "shopready.draft.loop";

export function WireLoop() {
  const { submit } = useLearner();
  const [steps, setSteps] = useState<Step[]>([]);
  const [picked, setPicked] = useState<Point | null>(null);
  const [danger, setDanger] = useState<Finding | null>(null);
  const [checked, setChecked] = useState<ReturnType<typeof gradeLoop> | null>(null);
  const [replay, setReplay] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const board = build(steps);

  // A phone that locks or reloads mid-task shouldn't cost the work.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT) ?? "[]");
      if (Array.isArray(saved)) setSteps(saved);
    } catch {
      /* no draft */
    }
  }, []);
  function keep(next: Step[]) {
    setSteps(next);
    setChecked(null);
    try {
      localStorage.setItem(DRAFT, JSON.stringify(next));
    } catch {
      /* fine without */
    }
  }
  function add(step: Step) {
    setDanger(slip(board, step));
    keep([...steps, step]);
  }
  function tap(p: Point) {
    if (!picked) return setPicked(p);
    setPicked(null);
    if (picked === p) return;
    const joined = board.joints.some(([a, b]) => (a === picked && b === p) || (a === p && b === picked));
    add({ do: joined ? "part" : "join", a: picked, b: p });
  }
  function undo() {
    setDanger(null);
    setPicked(null);
    keep(steps.slice(0, -1));
  }
  function check() {
    submit({ kind: "loop", steps });
    setChecked(gradeLoop(steps));
    setPicked(null);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: "nearest" }));
  }
  /** Back to how the board was after that many steps. */
  function resume(n: number) {
    setReplay(false);
    setPicked(null);
    setDanger(slip(build(steps.slice(0, n - 1)), steps[n - 1]));
    keep(steps.slice(0, n));
  }
  function restart() {
    setDanger(null);
    setPicked(null);
    keep([]);
  }

  const flagged = new Set(checked?.findings.flatMap((f) => f.points) ?? danger?.points ?? []);
  return (
    <Bench
      title="Wire a switch loop"
      lead="One switch, one light. Power comes in at the light box."
      stage={
        <>
          <Board
            joints={board.joints}
            tape={board.tape}
            switchOn={!!checked}
            lamp={checked?.on.lit ? "lit" : "off"}
            points={POINT_IDS}
            look={(p) => ({ tone: p === picked ? "picked" : flagged.has(p) ? "bad" : undefined })}
            onPoint={tap}
          />
          <p className="mt-3 min-h-[22px] text-center font-semibold" aria-live="polite">
            {picked ? `${cap(POINTS[picked].name)} to …` : board.joints.length === 0 ? "Tap two points to join them" : ""}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["W1", "W2"] as const).map((w) => (
              <button key={w} aria-pressed={board.tape.includes(w)} onClick={() => add({ do: "tape", at: w })} className={`btn max-sm:!px-2 max-sm:text-sm ${board.tape.includes(w) ? "btn-on" : ""}`}>
                {board.tape.includes(w) ? "Taped" : "Tape white"}, {POINTS[w].box} box
              </button>
            ))}
          </div>
        </>
      }
    >
      {danger && !checked && (
        <div role="alert" className="settle mb-5 rounded bg-bad-soft p-4">
          <p className="flex items-start gap-2 font-semibold text-bad">
            <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{danger.text}</span>
          </p>
          <p className="mt-3 flex items-center gap-2">
            <button onClick={undo} className="btn btn-small">
              Undo
            </button>
            <PageLink id={danger.cite} />
          </p>
        </div>
      )}
      {checked && (
        <div ref={resultRef} className="settle mb-5 scroll-mt-22" role="status">
          <Verdict tone={checked.pass ? "good" : "warn"} title={checked.pass ? (checked.slips.length ? "It works. Next time, without the slip." : "It works") : `${checked.findings.length} to fix`} />
          <table className="mt-3 w-full text-left">
            <thead className="text-sm text-mute">
              <tr>
                <th className="py-1.5 font-medium">Switch</th>
                <th className="font-medium">Light</th>
                <th className="font-medium">Lamp holder</th>
              </tr>
            </thead>
            <tbody>
              {(["off", "on"] as const).map((s) => (
                <tr key={s} className="border-t border-line">
                  <td className="py-2.5 font-semibold">{s === "off" ? "Off" : "On"}</td>
                  <td>
                    <span className={`badge ${checked[s].trips ? "bad" : checked[s].lit ? "warn" : ""}`}>{checked[s].trips ? "Breaker trips" : checked[s].lit ? "On" : "Off"}</span>
                  </td>
                  <td>{!checked[s].trips && <span className={`badge ${checked[s].holderLive ? "bad" : "good"}`}>{checked[s].holderLive ? "Live" : "Dead"}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-4 grid gap-3">
            {[...checked.findings, ...(checked.pass ? checked.slips : [])].map((f, i) => (
              <li key={i}>
                <span className={f.danger ? "font-semibold text-bad" : "font-semibold"}>{f.text}</span> <PageLink id={f.cite} />
              </li>
            ))}
          </ul>
          <button onClick={() => setReplay(true)} className="btn mt-4">
            <Footprints size={16} aria-hidden="true" /> Step through
          </button>
        </div>
      )}
      {replay && <OwnReplay work={{ kind: "loop", steps }} onResume={resume} onClose={() => setReplay(false)} />}
      <CardHead icon={<Cable size={13} />} title="Joints" note={board.joints.length || "None yet"} />
      {board.joints.length > 0 && (
        <ol className="mt-3 grid gap-2">
          {board.joints.map(([a, b]) => (
            <li key={`${a}${b}`} className="well flex min-h-11 items-center justify-between gap-3 py-1 pl-3.5 pr-1.5">
              <span className="font-medium">
                {cap(POINTS[a].name)} to {POINTS[b].name}
              </span>
              <button onClick={() => add({ do: "part", a, b })} className="grid h-9 w-9 shrink-0 place-items-center rounded-sm text-mute hover:bg-[#f1eae2] hover:text-ink" aria-label={`Remove ${POINTS[a].name} to ${POINTS[b].name}`}>
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={check} disabled={board.joints.length === 0 || !!checked} className="btn btn-go min-h-12 flex-1 sm:flex-none sm:px-10">
          Check
        </button>
        <button onClick={undo} disabled={steps.length === 0} className="btn min-h-12">
          Undo
        </button>
        <button onClick={restart} disabled={steps.length === 0} className="btn min-h-12">
          Clear
        </button>
      </div>
    </Bench>
  );
}
