"use client";
import { useState } from "react";
import { LOOP_MODEL, loopTest, POINT_IDS, POINTS, readLoopTest, SOLUTION, type Point } from "@/lib/circuit";
import { Bench, Board } from "./board";
import { FaultPanel, useFault } from "./fault-bench";
import { cap } from "./wire-loop";

function describe(test: string): string {
  const { a, b, on } = readLoopTest(test)!;
  return `${cap(POINTS[a].name)} to ${POINTS[b].name}, switch ${on ? "on" : "off"}`;
}

export function LoopFaults() {
  const bench = useFault("loop-fault", LOOP_MODEL);
  const [picked, setPicked] = useState<Point | null>(null);
  const [on, setOn] = useState(false);
  const last = bench.readings[bench.readings.length - 1];
  const probes = last && !picked ? readLoopTest(last.test) : null;

  function tap(p: Point) {
    if (bench.done) return;
    if (!picked) return setPicked(p);
    if (picked !== p) bench.test(loopTest(picked, p, on));
    setPicked(null);
  }

  return (
    <Bench
      title="Find the wiring fault"
      lead={bench.symptom ?? "\u00a0"}
      stage={
        <>
          <Board
            joints={SOLUTION}
            tape={["W1", "W2"]}
            switchOn={on}
            lamp="out"
            points={POINT_IDS}
            look={(p) => ({ tone: p === picked || p === probes?.a || p === probes?.b ? "picked" : undefined })}
            onPoint={tap}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="font-medium" aria-live="polite">
              {picked ? `${cap(POINTS[picked].name)} to …` : last ? `${last.value}` : "Tap two points to test between them"}
            </p>
            <div role="group" aria-label="Switch position" className="flex shrink-0 overflow-hidden rounded border-[1.5px] border-ink">
              {[false, true].map((v) => (
                <button key={String(v)} aria-pressed={on === v} onClick={() => setOn(v)} className={`min-h-10 px-4 font-semibold ${on === v ? "bg-ink text-white" : "bg-white hover:bg-steel"}`}>
                  {v ? "On" : "Off"}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 text-sm text-mute">Locked out, supply disconnected, lamp removed.</p>
        </>
      }
    >
      <FaultPanel
        m={LOOP_MODEL}
        bench={bench}
        describe={describe}
        onHint={(t) => {
          setOn(readLoopTest(t)!.on);
          setPicked(null);
          bench.test(t);
        }}
      />
    </Bench>
  );
}
