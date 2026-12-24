"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { State } from "@/lib/mastery";

export const STATE_WORD: Record<State, string> = { locked: "Locked", new: "Not started", learning: "Learning", ready: "Ready", due: "Due again" };

/** How full the square is tells the state; the colour only helps. */
export function StateMark({ state, size = 20, title }: { state: State; size?: number; title?: string }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} {...(title === "" ? { "aria-hidden": true } : { role: "img", "aria-label": title ?? STATE_WORD[state] })} className="shrink-0">
      {state === "locked" ? (
        <rect x="7" y="7" width="6" height="6" fill="#b4b6b3" />
      ) : (
        <>
          {state === "learning" && <path d="M1 10h18v9H1z" fill="#17181a" />}
          {state === "due" && <path d="M1 1h9v9h9v9H1z" fill="#17181a" />}
          {state === "ready" && <path d="M1 1h18v18H1z" fill="#17181a" />}
          <rect x="1.5" y="1.5" width="17" height="17" fill="none" stroke="#17181a" strokeWidth="1.5" />
          {state === "ready" && <path d="m5.5 10.5 3 3 6-7" fill="none" stroke="#fff" strokeWidth="2.2" />}
        </>
      )}
    </svg>
  );
}

/** A page an answer or a check rests on. */
export function PageLink({ id, title }: { id: string; title?: string }) {
  return (
    <Link href={`/learn/lesson/${id.split("-")[0]}#${id}`} className="link whitespace-nowrap text-sm">
      Page {id}
      {title && <span className="hidden whitespace-normal sm:inline">, {title}</span>}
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
