"use client";
import { useEffect, useRef, useState } from "react";
import { bestTest, judge, stillFits, type Diagnosis, type FaultModel, type Reading } from "@/lib/diagnose";
import { pickFault } from "@/lib/practice";
import { PageLink } from "./bits";
import { useLearner } from "./learner";

type Kind = "loop-fault" | "drain-fault";

/** State shared by both fault tasks: a hidden fault, the tests made so far and the answer. */
export function useFault(kind: Kind, m: FaultModel) {
  const { attempts, submit } = useLearner();
  const [fault, setFault] = useState<string | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [hints, setHints] = useState(0);
  const [done, setDone] = useState<Diagnosis | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setFault(pickFault(kind, attempts)), [kind]);

  return {
    fault,
    readings,
    done,
    symptom: fault && m.symptom(fault),
    test(test: string) {
      if (!fault || done || readings.some((r) => r.test === test)) return;
      setReadings((rs) => [...rs, { test, value: m.read(fault, test) }]);
    },
    hint(): string | null {
      if (!fault) return null;
      const t = bestTest(m, stillFits(m, m.symptom(fault), readings));
      if (t) setHints((n) => n + 1);
      return t;
    },
    answer(answer: string) {
      if (!fault) return;
      const tests = readings.map((r) => r.test);
      submit({ kind, fault, tests, answer, hints });
      setDone(judge(m, fault, tests, answer));
    },
    again() {
      setFault(pickFault(kind, attempts, fault ?? undefined));
      setReadings([]);
      setHints(0);
      setDone(null);
    },
  };
}

export function FaultPanel({ m, bench, describe, onHint }: { m: FaultModel; bench: ReturnType<typeof useFault>; describe: (test: string) => string; onHint: (test: string) => void }) {
  const [answer, setAnswer] = useState("");
  const [stuck, setStuck] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const { readings, done, fault } = bench;
  const name = (id: string) => m.faults.find((f) => f.id === id)!.name;
  const truth = m.faults.find((f) => f.id === fault);

  useEffect(() => {
    if (done) top.current?.scrollIntoView({ block: "nearest" });
  }, [done]);

  return (
    <>
      <div ref={top} role="status">
        {done && truth && (
          <div className={`settle mt-5 rounded p-4 ${done.verdict === "proved" ? "bg-ok-soft" : done.verdict === "wrong" ? "bg-stop-soft" : "bg-pick"}`}>
            <p className="text-lg font-semibold">{done.verdict === "proved" ? "Found and proved" : done.verdict === "wrong" ? `It was: ${truth.name.toLowerCase()}` : "Right, but not proved"}</p>
            {done.verdict !== "proved" && done.left.length > 1 && <p className="mt-1">Your tests also fit: {done.left.filter((l) => l !== fault).map(name).join("; ").toLowerCase()}.</p>}
            <p className="mt-2">
              {truth.fix} <PageLink id={truth.cite} />
            </p>
            <p className="mt-2 text-sm">
              {readings.length} {readings.length === 1 ? "test" : "tests"}. {done.par === readings.length && done.verdict === "proved" ? "That's the fewest it takes." : `It can be done in ${done.par}.`}
            </p>
          </div>
        )}
      </div>

      <h2 className="mt-6 font-semibold">Tests</h2>
      {readings.length === 0 ? (
        <p className="mt-1 text-mute">None yet</p>
      ) : (
        <ol className="mt-2 divide-y divide-line border-y border-line">
          {readings.map((r, i) => (
            <li key={r.test} className="py-2.5">
              <span className="flex justify-between gap-4">
                <span>{describe(r.test)}</span>
                <span className="shrink-0 font-semibold">{r.value}</span>
              </span>
              {done && <span className="block text-sm text-mute">{done.readings[i].ruledOut.length ? `Ruled out: ${done.readings[i].ruledOut.map(name).join("; ").toLowerCase()}` : "Ruled out nothing"}</span>}
            </li>
          ))}
        </ol>
      )}

      {done ? (
        <button
          onClick={() => {
            bench.again();
            setAnswer("");
            setStuck(false);
          }}
          className="btn btn-go mt-6 px-8"
        >
          Another fault
        </button>
      ) : (
        <>
          <button
            onClick={() => {
              const t = bench.hint();
              if (t) onHint(t);
              else setStuck(true);
            }}
            className="btn btn-small mt-3"
          >
            Suggest a test
          </button>
          {stuck && <p className="mt-2 text-sm">Your tests already point to one fault.</p>}
          <form
            className="mt-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (answer) bench.answer(answer);
            }}
          >
            <fieldset>
              <legend className="font-semibold">What is wrong?</legend>
              <div className="mt-2 grid gap-x-6 xl:grid-cols-2">
                {m.faults.map((f) => (
                  <label key={f.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line py-1.5 hover:bg-steel">
                    <input type="radio" name="fault" value={f.id} checked={answer === f.id} onChange={() => setAnswer(f.id)} className="h-5 w-5 shrink-0 accent-ink" />
                    {f.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <button disabled={!answer} className="btn btn-go mt-5 w-full sm:w-auto sm:px-8">
              Answer
            </button>
          </form>
        </>
      )}
    </>
  );
}
