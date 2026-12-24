"use client";
import { BookOpen, Check, Circle, Lock, RotateCcw, TrendingUp, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { State } from "@/lib/mastery";

export const STATE_WORD: Record<State, string> = { locked: "Locked", new: "Not started", learning: "Learning", ready: "Ready", due: "Due again" };

/** For charts. "brand" is the accent gradient. */
export const STATE_COLOUR: Record<State, string> = { ready: "brand", due: "#fbbf24", learning: "#f3b58c", new: "#e2d8cd", locked: "#efe8e0" };
export const STATES: State[] = ["ready", "due", "learning", "new", "locked"];
export const STATE_TONE: Record<State, string> = { locked: "", new: "", learning: "accent", ready: "good", due: "warn" };
const LOOK: Record<State, { icon: LucideIcon; tile: string }> = {
  ready: { icon: Check, tile: "bg-good-soft text-good" },
  due: { icon: RotateCcw, tile: "bg-warn-soft text-warn" },
  learning: { icon: TrendingUp, tile: "bg-soft text-accent-ink" },
  new: { icon: Circle, tile: "bg-white text-[#94877b] shadow-[inset_0_0_0_1.5px_#dfd5ca]" },
  locked: { icon: Lock, tile: "bg-[#f4efe9] text-[#a1958a]" },
};

/** The sign inside the tile tells the state; the colour only helps. */
export function StateMark({ state, size = 28, title }: { state: State; size?: number; title?: string }) {
  const { icon: Icon, tile } = LOOK[state];
  return (
    <span {...(title === "" ? { "aria-hidden": true } : { role: "img", "aria-label": title ?? STATE_WORD[state] })} className={`grid shrink-0 place-items-center ${tile}`} style={{ width: size, height: size, borderRadius: size * 0.32 }}>
      <Icon size={size * 0.54} strokeWidth={state === "locked" || state === "new" ? 2 : 2.6} aria-hidden="true" />
    </span>
  );
}

export const StateBadge = ({ state, children }: { state: State; children?: React.ReactNode }) => <span className={`badge ${STATE_TONE[state]}`}>{children ?? STATE_WORD[state]}</span>;

/** A page an answer or a check rests on. */
export function PageLink({ id, title }: { id: string; title?: string }) {
  return (
    <Link href={`/learn/lesson/${id.split("-")[0]}#${id}`} className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-full border border-line bg-white px-2.5 align-middle text-xs font-semibold text-accent-ink transition-colors hover:border-[#f3cfb6] hover:bg-soft">
      <BookOpen size={13} aria-hidden="true" className="shrink-0" />
      <span className="truncate">
        Page {id}
        {title && <span className="hidden sm:inline">, {title}</span>}
      </span>
    </Link>
  );
}

export function ago(iso: string, now: number): string {
  const min = Math.round((now - Date.parse(iso)) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`;
  const d = Math.round(min / 1440);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const DAY = new Intl.DateTimeFormat("en-CA", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const day = (iso: string) => DAY.format(new Date(iso));

/** A time on the reader's own clock. The server doesn't know their time zone, so it fills in after loading. */
export function ClockTime({ iso }: { iso: string }) {
  const [text, setText] = useState("");
  useEffect(() => setText(new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })), [iso]);
  return <time dateTime={iso}>{text}</time>;
}
