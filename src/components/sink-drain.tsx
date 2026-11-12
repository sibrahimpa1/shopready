"use client";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, RotateCcw, X } from "lucide-react";
import { PARTS, type DrainIssue } from "@/lib/activities";
import { CiteChip } from "./cite-chip";

function Glyph({ id }: { id: string }) {
  const s = { stroke: "#0369a1", strokeWidth: 5, fill: "none", strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0 rounded-lg bg-sky-50">
      {id === "tailpiece" && <path d="M20 6 V34" {...s} />}
      {id === "dw-tailpiece" && (
        <>
          <path d="M20 6 V34" {...s} />
          <path d="M20 16 H32" {...s} />
        </>
      )}
      {id === "p-trap" && <path d="M10 8 V22 Q10 32 20 32 Q30 32 30 22 V18" {...s} />}
      {id === "s-trap" && <path d="M10 6 V18 Q10 26 18 26 Q26 26 26 18 V36" {...s} stroke="#b91c1c" />}
      {id === "trap-arm" && <path d="M6 16 L34 22" {...s} />}
      {id === "flex" && <path d="M6 20 q3 -5 6 0 t6 0 t6 0 t6 0 t6 0" {...s} stroke="#b91c1c" strokeWidth={4} />}
      {id === "san-tee" && (
        <>
          <path d="M26 4 V36" {...s} />
          <path d="M8 20 Q20 20 26 26" {...s} />
        </>
      )}
      {id === "elbow" && <path d="M8 14 H20 Q28 14 28 22 V36" {...s} />}
    </svg>
  );
}

export function SinkDrainActivity() {
  const [parts, setParts] = useState<string[]>([]);
  const [result, setResult] = useState<{ pass: boolean; issues: DrainIssue[] } | null>(null);

  async function check() {
    const res = await fetch("/api/activity/drain", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ parts }),
    }).then((r) => r.json());
    setResult(res);
  }

  return (
    <div className="space-y-4 p-4">
      <p className="text-sm text-slate-600">
        Build a single-bowl sink drain from the basket strainer to the wall, in order. Same task as <CiteChip pageId="P1-4" />.
      </p>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="mx-auto mb-2 h-6 w-40 rounded-b-3xl border-x-4 border-b-4 border-slate-400 bg-white text-center text-[10px] font-bold leading-5 text-slate-500">
          SINK · basket strainer
        </div>
        {parts.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Tap parts below to build downward.</p>}
        <ol className="space-y-1.5">
          {parts.map((id, i) => {
            const p = PARTS.find((x) => x.id === id)!;
            return (
              <li key={`${id}-${i}`} className="fade-up flex items-center gap-3 rounded-xl bg-white p-2 ring-1 ring-slate-200">
                <span className="w-4 text-center text-xs font-bold text-slate-400">{i + 1}</span>
                <Glyph id={id} />
                <span className="flex-1 text-sm font-semibold">{p.name}</span>
                <button
                  onClick={() => {
                    setParts((ps) => ps.filter((_, j) => j !== i));
                    setResult(null);
                  }}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
                  aria-label={`Remove ${p.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-2 flex items-center justify-end gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          wall · drain &amp; vent <span className="inline-block h-8 w-2 rounded bg-slate-400" />
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Parts bin</p>
        <div className="grid grid-cols-2 gap-2">
          {PARTS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setParts((ps) => (ps.length < 8 ? [...ps, p.id] : ps));
                setResult(null);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 text-left hover:border-sky-400"
            >
              <Glyph id={p.id} />
              <span className="min-w-0">
                <span className="block text-xs font-bold leading-tight">{p.name}</span>
                <span className="block text-[10px] leading-tight text-slate-500">{p.note}</span>
              </span>
              <Plus className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-300" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button onClick={check} disabled={parts.length === 0} className="flex-1 rounded-xl bg-ink-900 py-3 text-sm font-bold text-white disabled:opacity-40">
          Check my drain
        </button>
        <button
          onClick={() => {
            setParts([]);
            setResult(null);
          }}
          className="rounded-xl border border-slate-200 px-3"
          aria-label="Start over"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {result && (
        <div className="fade-up space-y-2">
          {result.pass ? (
            <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Correct order, trap in place, vented at the wall. Next: the leak test at the bay.
            </div>
          ) : (
            result.issues.map((iss, i) => (
              <div
                key={i}
                className={`flex gap-2 rounded-xl border p-3 text-sm ${iss.severity === "critical" ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50"}`}
              >
                <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${iss.severity === "critical" ? "text-red-600" : "text-amber-600"}`} />
                <div>
                  <p>{iss.message}</p>
                  <div className="mt-1.5">
                    <CiteChip pageId={iss.cite} />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
