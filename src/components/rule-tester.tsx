"use client";
import { BookOpen, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { checkSafety } from "@/lib/safety";

/** Type what a learner might ask and see whether a rule stops it. */
export function RuleTester() {
  const [q, setQ] = useState("");
  const hit = q.trim().length > 1 ? checkSafety(q) : null;
  const tried = q.trim().length > 1;
  return (
    <section className="card-hero pad" aria-label="Try a question">
      <label className="grid gap-3 text-lg font-semibold tracking-[-0.02em]">
        Try a question
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="How do I cap a gas line?" className="field !min-h-12 !border-transparent !text-md font-normal tracking-normal text-ink" />
      </label>
      <p role="status" className="mt-3 flex min-h-8 flex-wrap items-center gap-2">
        {tried && (
          <>
            <span className={`badge !bg-white ${hit ? "!text-bad" : "!text-good"}`}>
              {hit ? <ShieldAlert size={14} aria-hidden="true" /> : <BookOpen size={14} aria-hidden="true" />}
              {hit ? "Stopped" : "Not stopped"}
            </span>
            <span>{hit ? `${hit.rule.label}, on “${hit.matched}”` : "It goes to the approved pages"}</span>
          </>
        )}
      </p>
    </section>
  );
}
