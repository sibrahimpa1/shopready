"use client";
import { DRAIN_CHECKS, DRAIN_MODEL, type DrainCheck } from "@/lib/drain";
import { Bench } from "./board";
import { DrainPicture } from "./drain-picture";
import { FaultPanel, useFault } from "./fault-bench";

const describe = (t: string) => DRAIN_CHECKS[t as DrainCheck];

export function DrainFaults() {
  const bench = useFault("drain-fault", DRAIN_MODEL);
  return (
    <Bench
      title="Find the drain fault"
      lead={bench.symptom ?? "\u00a0"}
      stage={
        <>
          <DrainPicture parts={["tailpiece", "p-trap", "trap-arm", "san-tee"]} slope="wall" />
          <p className="mt-2 px-1 text-sm text-mute">How it was meant to be built</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Checks">
            {DRAIN_MODEL.tests.map((t) => {
              const r = bench.readings.find((x) => x.test === t);
              return (
                <button key={t} disabled={!!r || !!bench.done} onClick={() => bench.test(t)} className={`btn !justify-between !px-3.5 text-left text-sm ${r ? "!border-[#f0c4a4] !bg-soft !text-ink" : ""}`}>
                  {describe(t)}
                  {r && <span className="shrink-0 font-bold text-accent-ink">{r.value}</span>}
                </button>
              );
            })}
          </div>
        </>
      }
    >
      <FaultPanel m={DRAIN_MODEL} bench={bench} describe={describe} onHint={(t) => bench.test(t)} />
    </Bench>
  );
}
