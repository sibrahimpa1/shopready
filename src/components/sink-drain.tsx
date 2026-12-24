"use client";
import { useState } from "react";
import { PARTS } from "@/lib/activities";
import { gradeDrain, type DrainBuild } from "@/lib/drain";
import { PageLink } from "./bits";
import { Bench } from "./board";
import { DrainPicture } from "./drain-picture";
import { useLearner } from "./learner";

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
              <button key={p.id} title={p.note} disabled={drain.parts.length >= 8} onClick={() => change({ parts: [...drain.parts, p.id] })} className="btn px-2 text-sm">
                {p.name}
              </button>
            ))}
          </div>
        </>
      }
    >
      {drain.parts.length === 0 ? (
        <p className="mt-4 text-mute">Add parts from the strainer down.</p>
      ) : (
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {drain.parts.map((id, i) => (
            <li key={i} className="flex min-h-11 items-center justify-between gap-3">
              <span>{name(id)}</span>
              <button onClick={() => change({ parts: drain.parts.filter((_, j) => j !== i) })} className="link min-h-8 text-sm" aria-label={`Remove ${name(id)}`}>
                Remove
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
          className="btn btn-go flex-1 sm:flex-none sm:px-8"
        >
          Run water
        </button>
        <button onClick={() => (setDrain(EMPTY), setResult(null))} disabled={drain.parts.length === 0} className="btn">
          Clear
        </button>
      </div>
      <div role="status">
        {result && (
          <div className="settle mt-6">
            <p className={`text-lg font-semibold ${result.pass ? "text-ok" : ""}`}>{result.pass ? "It holds" : `${result.issues.length} to fix`}</p>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
              {[
                ["Trap seal", SEAL[result.run.seal]],
                ["Flow", FLOW[result.run.flow]],
                ["Joints", result.run.leaks ? "Leaking" : "Dry"],
                ["Sewer gas", result.run.gas ? "Gets in" : "Kept out"],
              ].map(([k, v]) => (
                <div key={k} className="border-t border-line py-2">
                  <dt className="text-sm text-mute">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-3 grid gap-3">
              {result.issues.map((i) => (
                <li key={i.message}>
                  <span className={`font-semibold ${i.severity === "critical" ? "text-stop" : ""}`}>{i.message}</span> <PageLink id={i.cite} />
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
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <label key={v} className={`btn cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${value === v ? "bg-ink text-white hover:bg-ink" : ""}`}>
            <input type="radio" name={label} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
