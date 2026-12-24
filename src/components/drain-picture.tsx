"use client";
import type { DrainRun } from "@/lib/drain";

const PIPE = "#94877b";
const WATER = "#38a3e0";

interface Turtle {
  x: number;
  y: number;
}
type Drawn = { d: string; extra?: React.ReactNode; to: Turtle };

/** Each part continues where the last one ended, so a wrong order looks wrong. */
function draw(id: string, { x, y }: Turtle, slope: string): Drawn {
  const fall = slope === "wall" ? 14 : slope === "trap" ? -16 : 0;
  switch (id) {
    case "tailpiece":
      return { d: `M${x} ${y}v56`, to: { x, y: y + 56 } };
    case "dw-tailpiece":
      return { d: `M${x} ${y}v56M${x} ${y + 22}h-34`, to: { x, y: y + 56 } };
    case "p-trap":
      return { d: `M${x} ${y}v30a26 26 0 0 0 52 0v-14`, to: { x: x + 52, y: y + 16 } };
    case "s-trap":
      return { d: `M${x} ${y}v26a24 24 0 0 0 48 0v-6a20 20 0 0 1 40 0v96`, to: { x: x + 88, y: y + 110 } };
    case "trap-arm":
      return { d: `M${x} ${y}l92 ${fall}`, to: { x: x + 92, y: y + fall } };
    case "flex":
      return { d: `M${x} ${y}q8 -12 16 2t16 2t16 2t16 2`, to: { x: x + 64, y: y + 10 } };
    case "san-tee":
      return { d: `M${x} ${y}h18M${x + 18} ${y - 96}v196`, to: { x: x + 18, y: y + 100 } };
    default:
      return { d: `M${x} ${y}h6a12 12 0 0 1 12 12v88`, to: { x: x + 18, y: y + 100 } };
  }
}

export function DrainPicture({ parts, slope, run }: { parts: string[]; slope: string; run?: DrainRun | null }) {
  let at: Turtle = { x: 92, y: 84 };
  const drawn = parts.map((id) => {
    const from = at;
    const d = draw(id, from, slope);
    at = d.to;
    return { id, from, ...d };
  });
  const wide = Math.max(360, at.x + 40);
  const tall = Math.max(300, at.y + 24);
  return (
    <svg viewBox={`0 0 ${wide} ${tall}`} className="mx-auto block max-h-[420px] w-full rounded bg-[radial-gradient(90%_70%_at_50%_30%,#fffdfa,#f6eee5)] shadow-[inset_0_0_0_1px_#efe8e0]" role="img" aria-label={parts.length ? `Sink drain with ${parts.length} parts` : "Sink with nothing under it yet"}>
      <path d="M16 20h152v34a18 18 0 0 1-18 18H34a18 18 0 0 1-18-18z" fill="#fff" stroke={PIPE} strokeWidth="3" />
      <path d="M78 72h28v12H78z" fill={PIPE} />
      {drawn.map((p, i) => (
        <g key={i} className="settle" fill="none" strokeLinejoin="round">
          <path d={p.d} stroke={PIPE} strokeWidth="19" />
          <path d={p.d} stroke="#fff" strokeWidth="13" strokeDasharray={p.id === "flex" ? "4 3" : undefined} />
        </g>
      ))}
      {run &&
        drawn
          .filter((p) => p.id === "p-trap" || p.id === "s-trap")
          .map((p, i) => {
            const r = p.id === "p-trap" ? 26 : 24;
            const full = run.seal === "full";
            const { x, y } = p.from;
            const top = p.id === "p-trap" ? 30 : 26;
            return full ? (
              <path key={i} d={`M${x} ${y + top - 6}v6a${r} ${r} 0 0 0 ${2 * r} 0v-6`} fill="none" stroke={WATER} strokeWidth="13" />
            ) : (
              <path key={i} d={`M${x + r - 9} ${y + top + r - 1.5}a${r} ${r} 0 0 0 18 0`} fill="none" stroke={WATER} strokeWidth="11" />
            );
          })}
      {/* slip-joint nuts between parts */}
      {drawn.slice(0, -1).map((p, i) => (
        <rect key={i} x={p.to.x - 13} y={p.to.y - 4} width="26" height="8" rx="2" fill="#665c55" />
      ))}
      {run?.leaks && drawn[0] && <path d={`M${drawn[0].to.x - 20} ${drawn[0].to.y + 12}q-6 10 0 14q6 -4 0 -14z`} fill={WATER} />}
    </svg>
  );
}
