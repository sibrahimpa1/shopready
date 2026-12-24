"use client";
import { Camera, Tags } from "lucide-react";
import { useRef, useState } from "react";
import { BOARD, checkBoard, WIRE_LABELS, type WireLabel } from "@/lib/activities";
import { SOLUTION, type Point } from "@/lib/circuit";
import { SENDER } from "@/lib/sender";
import { PageLink } from "./bits";
import { Bench, Board, Verdict } from "./board";
import { useLearner } from "./learner";
import { CardHead } from "./ui";
import { cap } from "./wire-loop";

// The label task names conductors by box; the board drawing names them by cable.
const POINT_OF: Record<string, Point> = { L1: "SB", L2: "SW", L3: "W1", L4: "B1", L5: "SG", S1: "W2", S2: "B2", S3: "G2" };
const WIRE_AT = Object.fromEntries(Object.entries(POINT_OF).map(([w, p]) => [p, w])) as Record<Point, string>;
const SHORT: Record<WireLabel, string> = { line: "Line", neutral: "Neutral", "switch leg": "Switch leg", "re-identified line": "Re-id line", bond: "Bond" };

export function LabelLoop() {
  const { submit, me } = useLearner();
  const [labels, setLabels] = useState<Record<string, WireLabel | null>>({});
  const [at, setAt] = useState("L1");
  const [result, setResult] = useState<ReturnType<typeof checkBoard> | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const done = BOARD.filter((w) => labels[w.id]).length;
  const wire = BOARD.find((w) => w.id === at)!;

  function pick(label: WireLabel) {
    const next = { ...labels, [at]: label };
    setLabels(next);
    setResult(null);
    const order = BOARD.map((w) => w.id);
    const from = order.indexOf(at);
    const free = [...order.slice(from + 1), ...order.slice(0, from)].find((id) => !next[id]);
    if (free) setAt(free);
  }
  function check() {
    submit({ kind: "label", labels });
    setResult(checkBoard(labels));
  }
  async function send(f: File) {
    setSending(true);
    setPhoto(null);
    const form = new FormData();
    form.set("photo", f);
    form.set("id", crypto.randomUUID());
    try {
      const res = await fetch("/api/activity/board/photo", { method: "POST", headers: { [SENDER]: me.id }, body: form });
      const data = await res.json();
      if (!res.ok) setPhoto(data.error);
      else if (data.mode === "instructor") setPhoto("Sent to your instructor. The answer comes back under Ask.");
      else {
        setResult(data);
        setPhoto(`Read ${data.read} labels from your photo.`);
      }
    } catch {
      setPhoto("No signal. Try again when you're connected.");
    } finally {
      setSending(false);
    }
  }

  const missed = result?.results.filter((r) => !r.correct) ?? [];
  return (
    <Bench
      title="Label a switch loop"
      lead={`${cap(wire.insulation)}, ${wire.cable} cable, ${wire.box} box`}
      stage={
        <Board
          joints={SOLUTION}
          tape={["W1", "W2"]}
          lamp="off"
          points={Object.values(POINT_OF)}
          look={(p) => {
            const w = WIRE_AT[p];
            const r = result?.results.find((x) => x.wireId === w);
            return { text: labels[w] ? SHORT[labels[w]!] : undefined, tone: r ? (r.correct ? "good" : "bad") : w === at ? "picked" : undefined };
          }}
          onPoint={(p) => setAt(WIRE_AT[p])}
        />
      }
    >
      <CardHead icon={<Tags size={13} />} title="Label it" note={`${done} of ${BOARD.length}`} />
      <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-3">
        {WIRE_LABELS.map((l) => (
          <button key={l} aria-pressed={labels[at] === l} onClick={() => pick(l)} className={`btn min-h-12 !px-2 ${labels[at] === l ? "btn-on" : ""}`}>
            {cap(l)}
          </button>
        ))}
      </div>
      <div className="mt-6 flex gap-2">
        <button onClick={check} disabled={done === 0 || !!result} className="btn btn-go min-h-12 flex-1 sm:flex-none sm:px-8">
          Check {done} of {BOARD.length}
        </button>
        <button
          onClick={() => {
            setLabels({});
            setResult(null);
            setAt("L1");
          }}
          disabled={done === 0}
          className="btn min-h-12"
        >
          Clear
        </button>
      </div>
      <div role="status">
        {result && (
          <div className="settle mt-6">
            <Verdict tone={missed.length ? "warn" : "good"} title={missed.length ? `${result.score} of ${result.total} right` : "All right"} />
            <ul className="mt-3 divide-y divide-line">
              {missed.map((r) => {
                const w = BOARD.find((b) => b.id === r.wireId)!;
                return (
                  <li key={r.wireId} className="py-3">
                    <span className="font-semibold">
                      {cap(w.insulation)}, {w.box} box.
                    </span>{" "}
                    {r.feedback} <PageLink id={r.cite} />
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      <div className="mt-6 border-t border-line pt-5">
        <button onClick={() => file.current?.click()} disabled={sending} className="btn">
          <Camera size={17} aria-hidden="true" /> {sending ? "Sending" : "Send a photo of your board"}
        </button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => (e.target.files?.[0] && void send(e.target.files[0]), (e.target.value = ""))} />
        {photo && (
          <p role="status" className="mt-3 text-mute">
            {photo}
          </p>
        )}
      </div>
    </Bench>
  );
}
