"use client";
import { Activity, Lightbulb } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { bestTest, judge, stillFits, type Diagnosis, type FaultModel, type Reading } from "@/lib/diagnose";
import { pickFault } from "@/lib/practice";
import { PageLink } from "./bits";
import { Verdict } from "./board";
import { useLearner } from "./learner";
import { CardHead } from "./ui";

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
      <div ref={top} role="status" className="scroll-mt-22">
        {done && truth && (
          <div className="settle mb-6">
            <Verdict tone={done.verdict === "proved" ? "good" : done.verdict === "wrong" ? "bad" : "warn"} title={done.verdict === "proved" ? "Found and proved" : done.verdict === "wrong" ? `It was: ${truth.name.toLowerCase()}` : "Right, but not proved"}>
              {done.verdict !== "proved" && done.left.length > 1 && <p className="mt-2">Your tests also fit: {done.left.filter((l) => l !== fault).map(name).join("; ").toLowerCase()}.</p>}
              <p className="mt-2">{truth.fix}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <PageLink id={truth.cite} />
                <span>
                  {readings.length} {readings.length === 1 ? "test" : "tests"}. {done.par === readings.length && done.verdict === "proved" ? "That's the fewest it takes." : `It can be done in ${done.par}.`}
                </span>
              </p>
            </Verdict>
          </div>
        )}
      </div>

      <CardHead icon={<Activity size={13} />} title="Tests" note={readings.length === 0 ? "None yet" : readings.length}>
        {!done && (
          <button
            onClick={() => {
              const t = bench.hint();
              if (t) onHint(t);
              else setStuck(true);
            }}
            className="btn btn-small"
          >
            <Lightbulb size={15} aria-hidden="true" /> Suggest a test
          </button>
        )}
      </CardHead>
      {readings.length > 0 && (
        <ol className="mt-3 grid gap-2">
          {readings.map((r, i) => (
            <li key={r.test} className="well settle px-3.5 py-2.5">
              <span className="flex items-center justify-between gap-4">
                <span>{describe(r.test)}</span>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 font-semibold shadow-[inset_0_0_0_1px_#efe8e0]">{r.value}</span>
              </span>
              {done && <span className="mt-1 block text-sm text-mute">{done.readings[i].ruledOut.length ? `Ruled out: ${done.readings[i].ruledOut.map(name).join("; ").toLowerCase()}` : "Ruled out nothing"}</span>}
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
          className="btn btn-go mt-6 min-h-12 px-8"
        >
          Another fault
        </button>
      ) : (
        <>
          {stuck && <p className="mt-3 text-sm text-mute">Your tests already point to one fault.</p>}
          <form
            className="mt-6 border-t border-line pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (answer) bench.answer(answer);
            }}
          >
            <fieldset>
              <legend className="text-md font-semibold">What is wrong?</legend>
              <div className="mt-3 grid gap-2 xl:grid-cols-2">
                {m.faults.map((f) => (
                  <label key={f.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-3 py-2 font-medium leading-snug transition-colors ${answer === f.id ? "border-accent bg-soft" : "border-line hover:bg-well"}`}>
                    <input type="radio" name="fault" value={f.id} checked={answer === f.id} onChange={() => setAnswer(f.id)} />
                    {f.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <button disabled={!answer} className="btn btn-go mt-5 min-h-12 w-full sm:w-auto sm:px-10">
              Answer
            </button>
          </form>
        </>
      )}
    </>
  );
}
