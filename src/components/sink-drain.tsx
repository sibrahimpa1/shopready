"use client";
import { Droplets, ListOrdered, X } from "lucide-react";
import { useState } from "react";
import { PARTS } from "@/lib/activities";
import { gradeDrain, type DrainBuild } from "@/lib/drain";
import { PageLink } from "./bits";
import { Bench, Verdict } from "./board";
import { DrainPicture } from "./drain-picture";
import { useLearner } from "./learner";
import { CardHead } from "./ui";

const EMPTY: DrainBuild = { parts: [], slope: "level", washer: "nut" };
const SEAL = { full: "Full", siphoned: "Siphoned out", none: "No trap" };
const FLOW = { clear: "Clear", slow: "Slow", blocked: "Goes nowhere" };

export function SinkDrain() {
  const { submit } = useLearner();
  const [drain, setDrain] = useState<DrainBuild>(EMPTY);
  const [result, setResult] = useState<ReturnType<typeof gradeDrain> | null>(null);
  const change = (patch: Partial<DrainBuild>) => {
    setDrain((d) => ({ ...d, ...patch }));
    setResult(null);
  };
  const name = (id: string) => PARTS.find((p) => p.id === id)!.name;

  return (
    <Bench
      title="Build a sink drain"
      lead="Strainer to wall, one bowl."
      stage={
        <>
          <DrainPicture parts={drain.parts} slope={drain.slope} run={result?.run} />
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Parts">
            {PARTS.map((p) => (
              <button key={p.id} title={p.note} disabled={drain.parts.length >= 8} onClick={() => change({ parts: [...drain.parts, p.id] })} className="btn !min-h-11 !px-2 text-sm leading-tight">
                {p.name}
              </button>
            ))}
          </div>
        </>
      }
    >
      <CardHead icon={<ListOrdered size={13} />} title="Your build" note={drain.parts.length === 0 ? "Add parts from the strainer down" : drain.parts.length} />
      {drain.parts.length > 0 && (
        <ol className="mt-3 grid gap-2">
          {drain.parts.map((id, i) => (
            <li key={i} className="well settle flex min-h-11 items-center gap-3 pl-3.5 pr-1.5">
              <span className="text-sm font-bold text-accent-ink tabular-nums">{i + 1}</span>
              <span className="flex-1 font-medium">{name(id)}</span>
              <button onClick={() => change({ parts: drain.parts.filter((_, j) => j !== i) })} className="grid h-9 w-9 place-items-center rounded-sm text-mute hover:bg-[#f1eae2] hover:text-ink" aria-label={`Remove ${name(id)}`}>
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <Choice label="Trap arm slopes" value={drain.slope} onChange={(slope) => change({ slope })} options={[["wall", "To the wall"], ["level", "Level"], ["trap", "To the trap"]]} />
      <Choice label="Washer taper faces" value={drain.washer} onChange={(washer) => change({ washer })} options={[["fitting", "The fitting"], ["nut", "The nut"]]} />
      <div className="mt-6 flex gap-2">
        <button
          onClick={() => {
            submit({ kind: "drain", ...drain });
            setResult(gradeDrain(drain));
          }}
          disabled={drain.parts.length === 0 || !!result}
          className="btn btn-go min-h-12 flex-1 sm:flex-none sm:px-8"
        >
          <Droplets size={17} aria-hidden="true" /> Run water
        </button>
        <button onClick={() => (setDrain(EMPTY), setResult(null))} disabled={drain.parts.length === 0} className="btn min-h-12">
          Clear
        </button>
      </div>
      <div role="status">
        {result && (
          <div className="settle mt-6">
            <Verdict tone={result.pass ? "good" : "warn"} title={result.pass ? "It holds" : `${result.issues.length} to fix`} />
            <dl className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  ["Trap seal", SEAL[result.run.seal], result.run.seal === "full"],
                  ["Flow", FLOW[result.run.flow], result.run.flow === "clear"],
                  ["Joints", result.run.leaks ? "Leaking" : "Dry", !result.run.leaks],
                  ["Sewer gas", result.run.gas ? "Gets in" : "Kept out", !result.run.gas],
                ] as const
              ).map(([k, v, ok]) => (
                <div key={k} className="well px-3.5 py-2.5">
                  <dt className="text-sm text-mute">{k}</dt>
                  <dd className={`font-semibold ${ok ? "text-good" : "text-bad"}`}>{v}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-4 grid gap-3">
              {result.issues.map((i) => (
                <li key={i.message}>
                  <span className={`font-semibold ${i.severity === "critical" ? "text-bad" : ""}`}>{i.message}</span> <PageLink id={i.cite} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Bench>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset className="mt-5">
      <legend className="font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <label key={v} className={`btn cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${value === v ? "btn-on" : ""}`}>
            <input type="radio" name={label} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
