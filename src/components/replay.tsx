"use client";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { skillById, type SkillId } from "@/content/skills";
import type { Recorded } from "@/lib/attempts";
import type { Work } from "@/lib/practice";
import { firstSlip, framesOf, type Frame } from "@/lib/replay";
import { ago, PageLink } from "./bits";
import { Board } from "./board";
import { DrainPicture } from "./drain-picture";
import { Alert, Avatar } from "./ui";

const TONE = { good: "text-good", warn: "text-warn", bad: "text-bad" };
const DOT = { good: "bg-good", warn: "bg-[#d97706]", bad: "bg-bad" };

/** A panel over the page. The browser keeps the focus inside, closes it on Escape and puts the focus back. */
function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} className="sheet">
      <div className="flex max-h-[inherit] flex-col">{children}</div>
    </dialog>
  );
}

const Close = () => (
  <button onClick={(e) => e.currentTarget.closest("dialog")!.close()} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-sm text-mute hover:bg-well hover:text-ink">
    <X size={19} aria-hidden="true" />
  </button>
);

/** Someone's attempt, for the instructor. Who else slipped the same way is one tap further. */
export function RecordedReplay({ id, now, onClose }: { id: string; now: number; onClose: () => void }) {
  const [at, setAt] = useState(id);
  const [got, setGot] = useState<Recorded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let on = true;
    setError(null);
    fetch(`/api/attempts/${at}`)
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => on && (ok ? setGot(data) : setError(data.error)))
      .catch(() => on && setError("No connection."));
    return () => void (on = false);
  }, [at, tries]);

  return (
    <Sheet label="Replay" onClose={onClose}>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 md:px-6">
        {got && <Avatar name={got.learner} />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-md">{got ? got.learner : "Replay"}</h2>
          {got && (
            <p className="truncate text-sm text-mute">
              {skillById(got.skill as SkillId)!.name}, {ago(got.at, now)}
            </p>
          )}
        </div>
        <Close />
      </header>
      {error ? (
        <div className="grid justify-items-start gap-3 p-6">
          <Alert>{error}</Alert>
          <button onClick={() => setTries(tries + 1)} className="btn">
            Try again
          </button>
        </div>
      ) : got ? (
        <Player key={got.id} work={got.work}>
          {got.same.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="text-base">Same slip</h3>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {got.same.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => setAt(s.id)} className="btn btn-small !pl-1.5" aria-label={`Replay ${s.learner}`}>
                      <Avatar name={s.learner} small /> {s.learner}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Player>
      ) : (
        <p role="status" className="grid min-h-80 place-items-center text-mute">
          Loading
        </p>
      )}
    </Sheet>
  );
}

/** Your own work, straight from the phone. `onResume` puts the bench back to the step on screen. */
export function OwnReplay({ work, onResume, onClose }: { work: Work; onResume: (steps: number) => void; onClose: () => void }) {
  return (
    <Sheet label="Step through" onClose={onClose}>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 md:px-6">
        <h2 className="flex-1 text-md">Step through</h2>
        <Close />
      </header>
      <Player work={work} onResume={onResume} />
    </Sheet>
  );
}

function Player({ work, onResume, children }: { work: Work; onResume?: (steps: number) => void; children?: React.ReactNode }) {
  const [frames] = useState(() => framesOf(work) ?? []);
  const [n, setN] = useState(() => firstSlip(frames));
  const [playing, setPlaying] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const last = frames.length - 1;
  const f = frames[n];

  useEffect(() => {
    if (!playing) return;
    if (n === last) return setPlaying(false);
    // Long enough to read when something happened.
    const t = setTimeout(() => setN(n + 1), f.tone ? 2600 : 1000);
    return () => clearTimeout(t);
  }, [playing, n, last, f]);
  useEffect(() => {
    // Only the list scrolls, never the page behind it.
    const ol = list.current!;
    const li = ol.children[n] as HTMLElement;
    if (li.offsetTop < ol.scrollTop || li.offsetTop + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = li.offsetTop - ol.clientHeight / 2;
  }, [n]);
  const go = (to: number) => (setPlaying(false), setN(Math.min(last, Math.max(0, to))));

  return (
    <div className="grid min-h-0 gap-x-7 gap-y-4 overflow-y-auto p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)] md:p-6">
      <div className="min-w-0">
        <Stage frame={f} />
        {frames.length > 1 && (
          <div className="mt-3 flex items-center gap-1.5">
            <button onClick={() => go(n - 1)} disabled={n === 0} aria-label="Back a step" className="btn !w-10 !p-0">
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button onClick={() => (playing ? setPlaying(false) : (n === last && setN(0), setPlaying(true)))} aria-label={playing ? "Pause" : "Play"} className="btn btn-go !w-10 !p-0">
              {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            </button>
            <button onClick={() => go(n + 1)} disabled={n === last} aria-label="On a step" className="btn !w-10 !p-0">
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <input type="range" min={0} max={last} value={n} onChange={(e) => go(Number(e.target.value))} aria-label="Step" aria-valuetext={`${n + 1} of ${frames.length}, ${f.title}`} className="mx-2 h-10 min-w-0 flex-1 accent-accent" />
            <span className="w-12 shrink-0 text-right text-sm text-mute tabular-nums">
              {n + 1}/{frames.length}
            </span>
          </div>
        )}
      </div>
      <div className="min-w-0">
        <div aria-live={playing ? "off" : "polite"} className={`rounded p-4 ${f.tone === "bad" ? "bg-bad-soft" : f.tone === "warn" ? "bg-warn-soft" : f.tone === "good" ? "bg-good-soft" : "bg-well"}`}>
          <p className={`font-semibold ${f.tone ? TONE[f.tone] : ""}`}>
            {f.title}
            {f.value && `: ${f.value.toLowerCase()}`}
          </p>
          {f.notes.map((t) => (
            <p key={t} className="mt-1.5">
              {t}
            </p>
          ))}
          {f.cite && f.tone !== "good" && (
            <p className="mt-2.5">
              <PageLink id={f.cite} />
            </p>
          )}
        </div>
        <ol ref={list} className="relative mt-3 grid max-h-52 content-start gap-0.5 overflow-y-auto md:max-h-[352px]" aria-label="Steps">
          {frames.map((x, i) => (
            <li key={i}>
              <button onClick={() => go(i)} aria-current={i === n ? "step" : undefined} className={`flex min-h-9 w-full items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-left text-sm ${i === n ? "bg-soft font-semibold" : "hover:bg-well"}`}>
                <span className="w-5 shrink-0 text-right text-xs text-mute tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">{x.title}</span>
                {x.tone && <span role="img" aria-label={x.tone === "good" ? "Good" : "Slip"} className={`h-2 w-2 shrink-0 rounded-full ${DOT[x.tone]}`} />}
              </button>
            </li>
          ))}
        </ol>
        {onResume && n < last && (
          <button onClick={() => onResume(n + 1)} className="btn mt-4 w-full">
            Carry on from here
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

function Stage({ frame: { title, board, drain } }: { frame: Frame }) {
  if (drain) return <DrainPicture parts={drain.parts} slope={drain.slope} run={drain.run} />;
  return <Board joints={board!.joints} tape={board!.tape} switchOn={board!.switchOn} lamp={board!.lamp} look={(p) => board!.marks[p] ?? {}} picture={`The board: ${title}`} />;
}
