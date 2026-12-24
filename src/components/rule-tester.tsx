"use client";
import { useState } from "react";
import { checkSafety } from "@/lib/safety";

/** Type what a learner might ask and see whether a rule stops it. */
export function RuleTester() {
  const [q, setQ] = useState("");
  const hit = q.trim().length > 1 ? checkSafety(q) : null;
  return (
    <div className="mt-3">
      <label className="grid gap-1.5 font-semibold">
        Try a question
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="How do I cap a gas line?" className="field font-normal" />
      </label>
      <p role="status" className="mt-2 min-h-[22px]">
        {q.trim().length > 1 &&
          (hit ? (
            <>
              <span className="font-semibold text-stop">Stopped</span> by {hit.rule.label.toLowerCase()}, on “{hit.matched}”
            </>
          ) : (
            "Not stopped. It goes to the approved pages."
          ))}
      </p>
    </div>
  );
}
