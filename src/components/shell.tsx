"use client";
import { BookOpen, CalendarDays, ChevronDown, FileCheck2, Gauge, GraduationCap, House, Inbox, MessageCircleQuestionMark, ShieldAlert, ChartColumn, Zap, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { User } from "@/content/roster";
import { signOut } from "@/lib/device";
import { Avatar } from "./ui";

interface Place {
  href: string;
  label: string;
  icon: LucideIcon;
  also?: string[];
}
const LEARN: Place[] = [
  { href: "/learn", label: "Today", icon: House },
  { href: "/learn/practice", label: "Practice", icon: Wrench },
  { href: "/learn/ask", label: "Ask", icon: MessageCircleQuestionMark },
  { href: "/learn/pages", label: "Lessons", icon: BookOpen, also: ["/learn/lesson"] },
];
const TEACH: Place[] = [
  { href: "/instructor", label: "Overview", icon: Gauge },
  { href: "/instructor/session", label: "Session", icon: CalendarDays },
  { href: "/instructor/questions", label: "Questions", icon: Inbox },
  { href: "/instructor/materials", label: "Sources", icon: FileCheck2 },
  { href: "/pilot", label: "Results", icon: ChartColumn },
  { href: "/instructor/safety", label: "Rules", icon: ShieldAlert },
];

const REPO = "https://github.com/sibrahimpa1/shopready";

export function Shell({ user, demo, status, badges = {}, children }: { user: User; demo: boolean; status?: React.ReactNode; badges?: Record<string, number>; children: React.ReactNode }) {
  const path = usePathname();
  const places = user.role === "instructor" ? TEACH : LEARN;
  const under = (base: string) => path === base || path.startsWith(`${base}/`);
  const here = places.filter((p) => under(p.href) || p.also?.some(under)).sort((a, b) => b.href.length - a.href.length)[0] ?? places[0];
  const items = places.map((p) => ({ ...p, on: p === here, n: badges[p.href] ?? 0 }));

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1440px] flex-col">
      <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50">
        Skip to content
      </a>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 h-10 bg-linear-to-b from-canvas to-transparent" aria-hidden="true" />
      <header className="sticky top-2 z-30 mx-2 mt-2 flex items-center gap-3 rounded-lg border border-line bg-white/92 py-2 pl-2.5 pr-2 shadow-card backdrop-blur-lg md:top-3 md:mx-8 md:mt-3 lg:gap-6">
        <Link href={places[0].href} className="flex shrink-0 items-center gap-2.5 rounded-sm" aria-label="ShopReady">
          <Mark />
          <span className="text-md font-bold tracking-[-0.03em] md:hidden lg:inline">ShopReady</span>
        </Link>
        <nav aria-label="Places" className="mx-auto hidden items-center gap-0.5 md:flex">
          {items.map(({ icon: Icon, ...p }) => (
            <Link
              key={p.href}
              href={p.href}
              aria-current={p.on ? "page" : undefined}
              className={`flex min-h-10 items-center gap-2 rounded-full px-3 font-semibold transition-colors xl:px-4 ${p.on ? "bg-(image:--brand-text) text-white shadow-[0_8px_18px_-10px_#c2410c]" : "text-mute hover:bg-[#f6f0e9] hover:text-ink"}`}
            >
              <Icon size={17} strokeWidth={2.1} aria-hidden="true" className="max-xl:hidden" />
              {p.label}
              <Count n={p.n} on={p.on} />
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {status}
          <Me user={user} demo={demo} />
        </div>
      </header>
      <main id="main" className="grid w-full flex-1 content-start gap-4 px-3 pb-32 pt-5 md:gap-5 md:px-8 md:pb-14 md:pt-7">
        {children}
      </main>
      <nav aria-label="Places" className="fixed inset-x-2 bottom-2 z-30 mb-[env(safe-area-inset-bottom)] flex justify-between rounded-[22px] border border-line bg-white/95 p-1.5 shadow-pop backdrop-blur-lg md:hidden">
        {items.map(({ icon: Icon, ...p }) => (
          <Link
            key={p.href}
            href={p.href}
            aria-current={p.on ? "page" : undefined}
            className={`relative flex min-h-[54px] min-w-0 ${items.length > 4 ? "flex-auto" : "flex-1"} flex-col items-center justify-center gap-1 rounded-[16px] px-1 text-xs font-semibold tracking-[-0.02em] ${p.on ? "bg-(image:--brand-text) text-white" : "text-mute"}`}
          >
            <Icon size={19} strokeWidth={2.1} aria-hidden="true" />
            {p.label}
            {p.n > 0 && (
              <span className="absolute right-[calc(50%-24px)] top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-xs font-bold leading-none text-white" aria-label={`${p.n} waiting`}>
                {p.n}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}

const Count = ({ n, on }: { n: number; on: boolean }) =>
  n > 0 ? (
    <span className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums ${on ? "bg-white text-accent-ink" : "bg-soft text-accent-ink"}`} aria-label={`${n} waiting`}>
      {n}
    </span>
  ) : null;

export const Mark = () => (
  <span className="coin !h-9 !w-9 !rounded-[11px]" aria-hidden="true">
    <Zap size={19} fill="currentColor" strokeWidth={1.5} />
  </span>
);

function Me({ user, demo }: { user: User; demo: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) ref.current?.removeAttribute("open");
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <details ref={ref} className="relative">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 whitespace-nowrap rounded-full py-0.5 pl-0.5 pr-2.5 transition-colors hover:bg-[#f6f0e9] [&::-webkit-details-marker]:hidden">
        <Avatar name={user.name} />
        <span className="text-left leading-tight">
          <span className="block text-sm font-semibold">{user.name}</span>
          {demo && <span className="block text-xs text-mute">Demo data</span>}
        </span>
        <ChevronDown size={15} className="text-mute" aria-hidden="true" />
      </summary>
      <div className="absolute right-0 z-30 mt-2 grid w-60 gap-0.5 rounded border border-line bg-white p-1.5 shadow-pop">
        <p className="flex items-center gap-2 px-3 py-2 text-sm text-mute">
          <GraduationCap size={16} aria-hidden="true" /> {user.role === "instructor" ? "Instructor" : "Learner"}
        </p>
        {demo && <p className="px-3 pb-2 text-xs text-mute">The people and pages are made up.</p>}
        <a href={REPO} className="rounded-sm px-3 py-2.5 font-medium hover:bg-well">
          Code on GitHub
        </a>
        <button onClick={() => signOut()} className="rounded-sm px-3 py-2.5 text-left font-medium hover:bg-well">
          {demo ? "Switch person" : "Sign out"}
        </button>
      </div>
    </details>
  );
}
