"use client";
import { POINTS, type Joint, type Point } from "@/lib/circuit";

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
  return kinds.includes("black") ? FILL.black : kinds.includes("white") ? FILL.white : kinds.includes("bare") ? COPPER : "#7d8083";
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
  points,
  look,
  onPoint,
}: {
  joints: Joint[];
  tape: ("W1" | "W2")[];
  switchOn?: boolean;
  lamp: "out" | "off" | "lit";
  points: Point[];
  look: (p: Point) => PointLook;
  onPoint: (p: Point) => void;
}) {
  return (
    <div className="relative mx-auto aspect-[400/536] w-full max-w-[min(600px,calc((100dvh-250px)*0.746))] min-w-[min(100%,340px)] select-none overflow-hidden rounded bg-steel">
      <svg viewBox="0 0 400 536" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {/* cables */}
        <path d="M-4 146H34" stroke="#a1a3a1" strokeWidth="20" />
        <path d="M226 262V356" stroke="#a1a3a1" strokeWidth="20" />
        {/* boxes */}
        <path d="M58 22H342L386 66V222L342 266H58L14 222V66z" fill="#dededb" stroke="#7d8083" strokeWidth="2" />
        <rect x="62" y="342" width="306" height="182" rx="6" fill="#dededb" stroke="#7d8083" strokeWidth="2" />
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
        <circle cx="268" cy="100" r="38" fill="#fff" stroke="#7d8083" strokeWidth="2" />
        {lamp !== "out" && <circle cx="268" cy="100" r="24" fill={lamp === "lit" ? "#ffd84d" : "#ececea"} stroke="#7d8083" strokeWidth="2" />}
        {lamp === "lit" && [0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M268 70V60" stroke="#8a6a00" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} 268 100)`} />)}
        <path d="M206 100H230M306 100H330" stroke="#7d8083" strokeWidth="6" />
        {/* switch */}
        <rect x="94" y="446" width="244" height="56" rx="6" fill="#fff" stroke="#7d8083" strokeWidth="2" />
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
      <span className="absolute left-[17%] top-[4.8%] text-xs font-semibold sm:text-sm">Light box</span>
      <span className="absolute right-[9.5%] top-[64.5%] text-xs font-semibold sm:text-sm">Switch box</span>
      {points.map((p) => {
        const l = look(p);
        const [x, y] = AT[p];
        const ring = l.tone === "picked" ? "ring-4 ring-go" : l.tone === "bad" ? "ring-4 ring-stop" : l.tone === "good" ? "ring-4 ring-ok" : "ring-2 ring-white";
        return (
          <button
            key={p}
            data-point={p}
            onClick={() => onPoint(p)}
            aria-label={`${POINTS[p].name}${l.text ? `, ${l.text}` : ""}`}
            aria-pressed={l.tone === "picked"}
            className="group absolute grid h-14 w-16 -translate-x-1/2 -translate-y-[18px] justify-items-center sm:h-16"
            style={{ left: `${x / 4}%`, top: `${y / 5.36}%` }}
          >
            <span className={`h-8 w-8 rounded-full border-2 border-ink/60 group-hover:scale-110 sm:h-9 sm:w-9 ${ring}`} style={{ background: FILL[POINTS[p].kind] }} />
            <span className={`mt-1 whitespace-nowrap rounded-sm px-1 text-xs font-semibold leading-4 ${l.text ? "bg-ink text-white" : "bg-white/85"}`}>{l.text ?? LABEL[p]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Task layout: the thing you work on, and beside it (below on a phone) what you know so far. */
export function Bench({ title, lead, stage, children }: { title: string; lead?: React.ReactNode; stage: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[minmax(0,620px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-y-0">
      <div className="sheet px-5 py-3 md:px-7 lg:col-start-2 lg:rounded-b-none lg:pb-0 lg:pt-6">
        <h1 className="sign text-xl md:text-2xl">{title}</h1>
        {lead && <p className="text-base font-medium md:mt-1 md:text-lg">{lead}</p>}
      </div>
      <div className="sheet p-3 md:p-5 lg:sticky lg:top-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">{stage}</div>
      <div className="sheet px-5 pb-5 pt-1 md:px-7 md:pb-7 lg:rounded-t-none">{children}</div>
    </div>
  );
}
