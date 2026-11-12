"use client";
import { useState } from "react";
import Link from "next/link";
import { Camera, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { BOARD, WIRE_LABELS, type WireLabel, type WireResult } from "@/lib/activities";
import { CiteChip } from "./cite-chip";
import { learnerName } from "./tutor-chat";

const SHORT: Record<WireLabel, string> = { line: "L", neutral: "N", "switch leg": "SL", "re-identified line": "RL", bond: "B" };
const CHIP: Record<WireLabel, string> = {
  line: "bg-ink-900 text-white",
  neutral: "bg-white text-ink-900 ring-1 ring-slate-300",
  "switch leg": "bg-red-600 text-white",
  "re-identified line": "bg-slate-700 text-white",
  bond: "bg-emerald-600 text-white",
};

// Geometry of the practice-board drawing: where each conductor runs and where its tag sits.
const WIRES: Record<string, { path: string; tag: [number, number]; color: string; taped?: boolean }> = {
  L1: { path: "M48 118 C70 110 70 80 78 62", tag: [78, 50], color: "#14181f" },
  L2: { path: "M48 122 C70 130 72 160 66 176", tag: [62, 190], color: "#ffffff" },
  L5: { path: "M48 126 C58 140 40 160 30 170", tag: [24, 184], color: "#c47a3a" },
  L3: { path: "M142 150 C160 130 168 110 170 92", tag: [172, 78], color: "#ffffff", taped: true },
  L4: { path: "M144 154 C170 150 186 140 196 130", tag: [210, 124], color: "#14181f" },
  S1: { path: "M262 286 C246 300 230 312 220 326", tag: [206, 334], color: "#ffffff", taped: true },
  S2: { path: "M268 286 C290 300 304 312 314 326", tag: [326, 334], color: "#14181f" },
  S3: { path: "M265 288 C266 330 262 380 262 398", tag: [262, 412], color: "#c47a3a" },
};

export function SwitchLoopActivity() {
  const [labels, setLabels] = useState<Record<string, WireLabel | null>>({});
  const [selected, setSelected] = useState<string>("L1");
  const [results, setResults] = useState<WireResult[] | null>(null);
  const [score, setScore] = useState<{ score: number; total: number } | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const resultFor = (id: string) => results?.find((r) => r.wireId === id);
  const done = BOARD.filter((w) => labels[w.id]).length;

  function pick(label: WireLabel) {
    setLabels((l) => ({ ...l, [selected]: label }));
    setResults(null);
    const order = BOARD.map((w) => w.id);
    const next = order.find((id, i) => i > order.indexOf(selected) && !labels[id]) ?? order.find((id) => !labels[id] && id !== selected);
    if (next) setSelected(next);
  }

  async function check() {
    setBusy(true);
    const res = await fetch("/api/activity/board", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ labels }),
    }).then((r) => r.json());
    setResults(res.results);
    setScore({ score: res.score, total: res.total });
    setBusy(false);
  }

  async function uploadPhoto(file: File) {
    setPhotoMsg("Checking your photo…");
    const form = new FormData();
    form.set("photo", file);
    form.set("learner", learnerName());
    const res = await fetch("/api/activity/board/photo", { method: "POST", body: form }).then((r) => r.json());
    if (res.error) return setPhotoMsg(res.error);
    if (res.mode === "instructor") return setPhotoMsg(`Sent to your instructor for review (${res.why}).`);
    setResults(res.results);
    setScore({ score: res.score, total: res.total });
    setPhotoMsg(`Read ${res.reading.wires.length} labels from your photo.`);
  }

  const sel = BOARD.find((w) => w.id === selected)!;

  return (
    <div className="space-y-4 p-4">
      <p className="text-sm text-slate-600">
        Tap each conductor on the practice board and give it a label. This is the same board as in <CiteChip pageId="E2-4" />.
      </p>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#ead7b2]">
        <svg viewBox="0 0 352 430" className="w-full" role="img" aria-label="Practice board with a light box and a switch box">
          <defs>
            <pattern id="grain" width="40" height="8" patternUnits="userSpaceOnUse">
              <path d="M0 4 Q10 2 20 4 T40 4" stroke="#d9c095" strokeWidth="1" fill="none" />
            </pattern>
          </defs>
          <rect width="352" height="430" fill="url(#grain)" />
          {/* supply cable from the panel */}
          <path d="M0 122 H50" stroke="#b9bec7" strokeWidth="12" strokeLinecap="round" />
          <text x="4" y="104" fontSize="9" fill="#6b5a3a" fontWeight="600">from panel (locked out)</text>
          {/* loop cable */}
          <path d="M140 152 C200 190 250 230 265 288" stroke="#b9bec7" strokeWidth="12" fill="none" strokeLinecap="round" />
          <text x="196" y="214" fontSize="9" fill="#6b5a3a" fontWeight="600" transform="rotate(42 196 214)">NMD90 14/2 loop</text>
          {/* light box (octagon) */}
          <polygon points="80,70 120,70 148,98 148,138 120,166 80,166 52,138 52,98" fill="#8c939e" stroke="#5c636e" strokeWidth="3" />
          <circle cx="100" cy="118" r="20" fill="#f3f4f6" stroke="#5c636e" strokeWidth="2" />
          <text x="100" y="122" fontSize="9" textAnchor="middle" fill="#374151" fontWeight="700">LAMP</text>
          {/* switch box */}
          <rect x="232" y="284" width="68" height="96" rx="4" fill="#8c939e" stroke="#5c636e" strokeWidth="3" />
          <rect x="252" y="306" width="28" height="52" rx="3" fill="#f3f4f6" stroke="#5c636e" strokeWidth="2" />
          <rect x="261" y="322" width="10" height="20" rx="2" fill="#9ca3af" />
          <text x="266" y="296" fontSize="8" textAnchor="middle" fill="#f9fafb" fontWeight="700">SWITCH</text>

          {Object.entries(WIRES).map(([id, w]) => {
            const r = resultFor(id);
            const label = labels[id];
            const isSel = id === selected;
            return (
              <g key={id} onClick={() => setSelected(id)} className="cursor-pointer" role="button" aria-label={`Conductor ${id}`}>
                {w.color === "#ffffff" && <path d={w.path} stroke="#6b7280" strokeWidth="7" fill="none" strokeLinecap="round" />}
                <path d={w.path} stroke={w.color} strokeWidth="5" fill="none" strokeLinecap="round" />
                {w.taped && <path d={w.path} stroke="#14181f" strokeWidth="6" fill="none" strokeDasharray="0 34 10 100" />}
                <circle
                  data-wire={id}
                  cx={w.tag[0]}
                  cy={w.tag[1]}
                  r="14"
                  fill={label ? "#ffc21f" : "#ffffff"}
                  stroke={r ? (r.correct ? "#059669" : "#dc2626") : isSel ? "#14181f" : "#9ca3af"}
                  strokeWidth={r || isSel ? 3.5 : 2}
                />
                <text x={w.tag[0]} y={w.tag[1] + 4} fontSize="10" textAnchor="middle" fontWeight="800" fill="#14181f">
                  {label ? SHORT[label] : id}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="rounded-2xl border border-slate-200 p-3.5">
        <p className="text-xs text-slate-500">
          Conductor <b className="text-ink-900">{selected}</b> · {sel.box === "light" ? "light box" : "switch box"} · {sel.cable} cable ·{" "}
          {sel.insulation}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {WIRE_LABELS.map((l) => (
            <button
              key={l}
              onClick={() => pick(l)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition first-letter:uppercase ${
                labels[selected] === l ? CHIP[l] + " ring-2 ring-brand-400 ring-offset-1" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={check}
          disabled={done === 0 || busy}
          className="flex-1 rounded-xl bg-ink-900 py-3 text-sm font-bold text-white disabled:opacity-40"
        >
          Check my labels ({done}/{BOARD.length})
        </button>
        <button
          onClick={() => {
            setLabels({});
            setResults(null);
            setScore(null);
            setSelected("L1");
          }}
          className="rounded-xl border border-slate-200 px-3"
          aria-label="Start over"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {score && (
        <div className="fade-up space-y-2">
          <p className={`text-sm font-bold ${score.score === score.total ? "text-emerald-700" : "text-ink-900"}`}>
            {score.score === score.total ? "All labels correct. Ready for the instructor check." : `${score.score} of ${score.total} correct`}
          </p>
          {results
            ?.filter((r) => !r.correct)
            .map((r) => (
              <div key={r.wireId} className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <p>
                    <b>{r.wireId}</b>: {r.feedback}
                  </p>
                  <div className="mt-1.5">
                    <CiteChip pageId={r.cite} />
                  </div>
                </div>
              </div>
            ))}
          {results && results.every((r) => r.correct) && (
            <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Every conductor matches lesson E2. Next: ask your instructor for the supervised power-up test.
            </div>
          )}
        </div>
      )}

      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-slate-300 p-3.5 text-sm hover:border-brand-400">
        <Camera className="h-5 w-5 text-slate-500" />
        <span>
          <b>At the shop?</b> Upload a photo of your own labelled board.
          <span className="block text-xs text-slate-500">{photoMsg ?? "The tutor reads your labels; the check itself is the same."}</span>
        </span>
        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
      </label>
      <p className="text-center text-xs text-slate-400">
        Done here? Try the <Link href="/learn/practice/sink-drain" className="font-semibold text-brand-700 underline">sink drain</Link>.
      </p>
    </div>
  );
}
