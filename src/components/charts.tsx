"use client";
import { useId, useState } from "react";

export interface Slice {
  value: number;
  colour: string;
  label: string;
}

/** A ring of parts with something in the middle. */
export function Ring({ slices, size = 168, width = 16, label, children, track = "#f1eae2" }: { slices: Slice[]; size?: number; width?: number; label: string; children?: React.ReactNode; track?: string }) {
  const id = useId();
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 3 : 0;
  let from = 0;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={label} className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#f59e0b" />
            <stop offset="1" stopColor="#c2410c" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={width} />
        {slices.map((s) => {
          const length = (s.value / total) * round;
          const at = from;
          from += length;
          return length > gap ? (
            <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.colour === "brand" ? `url(#${id})` : s.colour} strokeWidth={width} strokeDasharray={`${length - gap} ${round}`} strokeDashoffset={-at}>
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          ) : null;
        })}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

interface Dot {
  x: number;
  y: number;
}
/** A smooth line that never overshoots its points. */
function smooth(p: Dot[]): string {
  if (p.length < 2) return "";
  const slope = p.slice(1).map((b, i) => (b.y - p[i].y) / (b.x - p[i].x || 1));
  const tangent = p.map((_, i) => (i === 0 ? slope[0] : i === p.length - 1 ? slope[i - 1] : slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  return p
    .slice(1)
    .reduce((d, b, i) => {
      const a = p[i];
      const h = (b.x - a.x) / 3;
      return `${d}C${a.x + h} ${a.y + tangent[i] * h} ${b.x - h} ${b.y - tangent[i + 1] * h} ${b.x} ${b.y}`;
    }, `M${p[0].x} ${p[0].y}`);
}

export interface AreaPoint {
  x: number;
  y: number;
  label: string; // what the value is and when
}

/** Area chart that fills its box. Move or tap along it to read a value; arrow keys work too. */
export function AreaChart({ points, min, max, ticks, ends, line, curved = true, height = 180, label }: { points: AreaPoint[]; min: number; max: number; ticks: { y: number; text: string }[]; ends: [string, string]; line?: { y: number; text: string }; curved?: boolean; height?: number; label: string }) {
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const x0 = points[0].x;
  const x1 = points[points.length - 1].x;
  const px = (x: number) => (x1 === x0 ? 100 : ((x - x0) / (x1 - x0)) * 100);
  const py = (y: number) => 100 - ((y - min) / (max - min || 1)) * 100;
  const dots = points.map((p) => ({ x: px(p.x), y: py(p.y) }));
  const d = curved ? smooth(dots) : dots.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("");
  const hit = at === null ? points.length - 1 : at;
  const near = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100;
    setAt(dots.reduce((best, p, i) => (Math.abs(p.x - x) <= Math.abs(dots[best].x - x) ? i : best), 0));
  };
  return (
    <figure className="flex gap-3">
      <div className="relative w-7 shrink-0 text-right text-xs text-mute" style={{ height }} aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.y} className="absolute right-0 -translate-y-1/2 tabular-nums" style={{ top: `${py(t.y)}%` }}>
            {t.text}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div
          className="relative touch-pan-y"
          style={{ height }}
          tabIndex={0}
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={hit}
          aria-valuetext={points[hit].label}
          onPointerMove={near}
          onPointerDown={near}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
            if (!step) return;
            e.preventDefault();
            setAt(Math.min(points.length - 1, Math.max(0, hit + step)));
          }}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#ea6a12" stopOpacity="0.34" />
                <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <path key={t.y} d={`M0 ${py(t.y)}H100`} stroke="#efe8e0" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={`${d}V100H${dots[0].x}Z`} fill={`url(#${id})`} />
            {line && <path d={`M0 ${py(line.y)}H100`} stroke="#047857" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
            <path d={d} fill="none" stroke="#c2410c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {at !== null && <path d={`M${dots[at].x} 0V100`} stroke="#c2410c" strokeOpacity="0.35" vectorEffect="non-scaling-stroke" />}
          </svg>
          {line && (
            <span className="absolute left-1 translate-y-[4px] rounded-full bg-white/90 px-1.5 text-xs font-semibold text-good" style={{ top: `${py(line.y)}%` }} aria-hidden="true">
              {line.text}
            </span>
          )}
          <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-accent shadow-[0_1px_4px_rgb(60_35_15/0.4)]" style={{ left: `${dots[hit].x}%`, top: `${dots[hit].y}%` }} />
          {at !== null && (
            <span
              className="pointer-events-none absolute z-10 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white"
              style={{ left: `${dots[at].x}%`, top: `calc(${dots[at].y}% - 12px)`, translate: `${-dots[at].x}% -100%` }}
              aria-hidden="true"
            >
              {points[at].label}
            </span>
          )}
        </div>
        <div className="mt-2 flex justify-between text-xs text-mute" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      </div>
    </figure>
  );
}
