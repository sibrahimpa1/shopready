"use client";
import { ChevronLeft, CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { POINT_IDS, POINTS, type Joint, type Point } from "@/lib/circuit";

/** Where everything sits on the practice board, in a 400 x 536 drawing. */
export const AT: Record<Point, [number, number]> = {
  SB: [62, 74], SW: [62, 146], SG: [62, 218],
  LS: [206, 100], LB: [330, 100],
  W1: [150, 222], B1: [226, 222], G1: [302, 222],
  W2: [112, 388], B2: [188, 388], G2: [264, 388],
  S1: [118, 474], S2: [220, 474], GR: [312, 474],
};
const LABEL: Record<Point, string> = {
  SB: "Black", SW: "White", SG: "Bare", LB: "Brass", LS: "Silver", W1: "White", B1: "Black", G1: "Bare",
  W2: "White", B2: "Black", G2: "Bare", S1: "Brass", S2: "Brass", GR: "Green",
};
const FILL: Record<string, string> = { black: "#17181a", white: "#ffffff", bare: "#b8733a", brass: "#d3a63a", silver: "#c8cac9", green: "#3f9a62" };
const COPPER = FILL.bare;

const wireColour = (a: Point, b: Point) => {
  const kinds = [POINTS[a].kind, POINTS[b].kind] as string[];
  return kinds.includes("black") ? FILL.black : kinds.includes("white") ? FILL.white : kinds.includes("bare") ? COPPER : "#94877b";
};

function Wire({ d, colour, width = 7 }: { d: string; colour: string; width?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={colour === "#ffffff" ? "#55585b" : "#ffffff"} strokeWidth={width + 3} strokeLinecap="round" />
      <path d={d} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" />
    </>
  );
}

function curve(a: Point, b: Point): string {
  const [x1, y1] = AT[a];
  const [x2, y2] = AT[b];
  const bow = Math.hypot(x2 - x1, y2 - y1) * 0.16;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const mx = (x1 + x2) / 2 + ((y2 - y1) / len) * bow;
  const my = (y1 + y2) / 2 - ((x2 - x1) / len) * bow;
  return `M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`;
}

export interface PointLook {
  text?: string; // replaces the colour name under the point
  tone?: "picked" | "bad" | "good";
}

/**
 * The board itself. What a tap means is up to the task: joining, testing or labelling.
 * Points are real buttons on top of the drawing, so it works with a keyboard and a screen reader.
 */
export function Board({
  joints,
  tape,
  switchOn = false,
  lamp,
  points = POINT_IDS,
  look,
  onPoint,
  picture,
}: {
  joints: Joint[];
  tape: ("W1" | "W2")[];
  switchOn?: boolean;
  lamp: "out" | "off" | "lit";
  look: (p: Point) => PointLook;
} & ({ points: Point[]; onPoint: (p: Point) => void; picture?: undefined } | { points?: undefined; onPoint?: undefined; picture: string })) {
  const Tag = onPoint ? "button" : "span"; // a replay only shows them
  return (
    <div
      {...(picture === undefined ? {} : { role: "img", "aria-label": picture })}
      className={`relative mx-auto aspect-[400/536] w-full ${picture === undefined ? "max-w-[min(600px,calc((100dvh-250px)*0.746))] min-w-[min(100%,340px)]" : "max-w-[min(480px,calc((100dvh-270px)*0.746))] min-w-[min(100%,260px)]"} select-none overflow-hidden rounded bg-[radial-gradient(90%_70%_at_50%_30%,#fffdfa,#f6eee5)] shadow-[inset_0_0_0_1px_#efe8e0]`}
    >
      <svg viewBox="0 0 400 536" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {/* cables */}
        <path d="M-4 146H34" stroke="#b9ada2" strokeWidth="20" />
        <path d="M226 262V356" stroke="#b9ada2" strokeWidth="20" />
        {/* boxes */}
        <path d="M66 22H334Q342 22 348 28L380 60Q386 66 386 74V214Q386 222 380 228L348 260Q342 266 334 266H66Q58 266 52 260L20 228Q14 222 14 214V74Q14 66 20 60L52 28Q58 22 66 22z" fill="#ebe3da" stroke="#b9ada2" strokeWidth="2" />
        <rect x="62" y="342" width="306" height="182" rx="18" fill="#ebe3da" stroke="#b9ada2" strokeWidth="2" />
        {/* conductors fanning out of the cables */}
        {(["SB", "SW", "SG"] as const).map((p) => (
          <Wire key={p} d={`M20 146Q30 ${AT[p][1]} ${AT[p][0]} ${AT[p][1]}`} colour={FILL[POINTS[p].kind]} />
        ))}
        {(["W1", "B1", "G1"] as const).map((p) => (
          <Wire key={p} d={`M226 262Q226 244 ${AT[p][0]} ${AT[p][1]}`} colour={FILL[POINTS[p].kind]} />
        ))}
        {(["W2", "B2", "G2"] as const).map((p) => (
          <Wire key={p} d={`M226 346Q226 360 ${AT[p][0]} ${AT[p][1]}`} colour={FILL[POINTS[p].kind]} />
        ))}
        {tape.map((t) => (
          <path key={t} d={t === "W1" ? "M176 233l14 5" : "M142 377l14 -4"} stroke="#17181a" strokeWidth="9" />
        ))}
        {/* lamp holder */}
        <circle cx="268" cy="100" r="38" fill="#fff" stroke="#b9ada2" strokeWidth="2" />
        {lamp !== "out" && <circle cx="268" cy="100" r="24" fill={lamp === "lit" ? "#ffd84d" : "#f1eae2"} stroke="#b9ada2" strokeWidth="2" />}
        {lamp === "lit" && [0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M268 70V60" stroke="#8a6a00" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} 268 100)`} />)}
        <path d="M206 100H230M306 100H330" stroke="#b9ada2" strokeWidth="6" />
        {/* switch */}
        <rect x="94" y="446" width="244" height="56" rx="16" fill="#fff" stroke="#b9ada2" strokeWidth="2" />
        <path d={`M118 474H150${switchOn ? "L188 474" : "L182 454"}M188 474H220`} fill="none" stroke="#17181a" strokeWidth="4" strokeLinecap="round" />
        {/* points this task doesn't use are just drawn */}
        {(Object.keys(AT) as Point[])
          .filter((p) => !points.includes(p))
          .map((p) => (
            <circle key={p} cx={AT[p][0]} cy={AT[p][1]} r="9" fill={FILL[POINTS[p].kind]} stroke="#55585b" strokeWidth="1.5" />
          ))}
        {joints.map(([a, b]) => (
          <g key={`${a}${b}`} className="settle">
            <Wire d={curve(a, b)} colour={wireColour(a, b)} />
          </g>
        ))}
      </svg>
      <span className="absolute left-[17%] top-[4.8%] text-xs font-semibold text-mute sm:text-sm">Light box</span>
      <span className="absolute right-[9.5%] top-[64.9%] text-xs font-semibold text-mute sm:text-sm">Switch box</span>
      {points.map((p) => {
        const l = look(p);
        const [x, y] = AT[p];
        const ring = l.tone === "picked" ? "ring-4 ring-accent" : l.tone === "bad" ? "ring-4 ring-bad" : l.tone === "good" ? "ring-4 ring-good" : "ring-3 ring-white shadow-[0_3px_8px_rgb(60_35_15/0.3)]";
        return (
          <Tag
            key={p}
            {...(onPoint && { "data-point": p, onClick: () => onPoint(p), "aria-label": `${POINTS[p].name}${l.text ? `, ${l.text}` : ""}`, "aria-pressed": l.tone === "picked" })}
            className="group absolute grid h-14 w-16 -translate-x-1/2 -translate-y-[18px] justify-items-center sm:h-16"
            style={{ left: `${x / 4}%`, top: `${y / 5.36}%` }}
          >
            <span className={`h-8 w-8 rounded-full border border-ink/40 transition-transform group-hover:scale-110 sm:h-9 sm:w-9 ${ring}`} style={{ background: FILL[POINTS[p].kind] }} />
            <span className={`mt-1 whitespace-nowrap rounded-full px-1.5 text-xs font-semibold leading-[17px] ${l.text ? "bg-ink text-white" : "bg-white/90"}`}>{l.text ?? LABEL[p]}</span>
          </Tag>
        );
      })}
    </div>
  );
}

/** Task layout: the thing you work on, and beside it (below on a phone) what you know so far. */
export function Bench({ title, lead, stage, children }: { title: string; lead?: React.ReactNode; stage: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,620px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <div className="px-1 lg:col-start-2 lg:pt-1">
        <Link href="/learn/practice" className="link inline-flex items-center gap-1 text-sm">
          <ChevronLeft size={15} aria-hidden="true" /> Practice
        </Link>
        <h1 className="mt-1">{title}</h1>
        {lead && <p className="mt-0.5 text-md text-mute">{lead}</p>}
      </div>
      <div className="card p-3 md:p-5 lg:sticky lg:top-22 lg:col-start-1 lg:row-span-2 lg:row-start-1">{stage}</div>
      <div className="card pad">{children}</div>
    </div>
  );
}

/** What came of it: the verdict in colour, the detail under it. */
export const Verdict = ({ tone, title, children }: { tone: "good" | "bad" | "warn"; title: string; children?: React.ReactNode }) => (
  <div className={`rounded p-4 ${tone === "good" ? "bg-good-soft" : tone === "bad" ? "bg-bad-soft" : "bg-warn-soft"}`}>
    <p className={`flex items-center gap-2 text-lg font-semibold tracking-[-0.02em] ${tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : "text-warn"}`}>
      {tone === "good" ? <CircleCheck size={20} aria-hidden="true" className="shrink-0" /> : <CircleAlert size={20} aria-hidden="true" className="shrink-0" />}
      <span>{title}</span>
    </p>
    {children}
  </div>
);
