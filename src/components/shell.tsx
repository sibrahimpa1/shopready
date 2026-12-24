"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { User } from "@/content/roster";
import { signOut } from "@/lib/device";

const LEARN = [
  { href: "/learn", label: "Today", also: [] as string[] },
  { href: "/learn/practice", label: "Practice", also: [] },
  { href: "/learn/ask", label: "Ask", also: [] },
  { href: "/learn/pages", label: "Lessons", also: ["/learn/lesson"] },
];
const TEACH = [
  { href: "/instructor", label: "Board", also: [] as string[] },
  { href: "/instructor/session", label: "Session", also: [] },
  { href: "/instructor/questions", label: "Questions", also: [] },
  { href: "/instructor/materials", label: "Sources", also: [] },
  { href: "/pilot", label: "Results", also: [] },
  { href: "/instructor/safety", label: "Rules", also: [] },
];

const REPO = "https://github.com/sibrahimpa1/shopready";

/** The places double as the page title: the one you are in is simply the big word. */
export function Shell({ user, demo, status, badges = {}, children }: { user: User; demo: boolean; status?: React.ReactNode; badges?: Record<string, number>; children: React.ReactNode }) {
  const path = usePathname();
  const places = user.role === "instructor" ? TEACH : LEARN;
  const under = (base: string) => path === base || path.startsWith(`${base}/`);
  const here =
    places
      .filter((p) => under(p.href) || p.also.some(under))
      .sort((a, b) => b.href.length - a.href.length)[0] ?? places[0];
  const items = places.map((p) => ({ ...p, on: p === here, n: badges[p.href] ?? 0 }));

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50">
        Skip to content
      </a>
      <header className="mb-2 bg-go md:mb-3">
        <div className="mx-auto flex w-full max-w-[1480px] items-center gap-4 px-4 py-2 md:items-baseline md:gap-7 md:px-6 md:py-3">
        <Link href={places[0].href} className="flex shrink-0 items-center gap-1.5 text-sm font-semibold md:self-center" aria-label="ShopReady">
          <Bolt /> <span className="hidden lg:inline">ShopReady</span>
        </Link>
        <span className="sign text-xl md:hidden">{here.label}</span>
        <nav aria-label="Places" className="hidden items-baseline gap-6 md:flex">
          {items.map((p) => (
            <Link key={p.href} href={p.href} aria-current={p.on ? "page" : undefined} className={`sign ${p.on ? "text-2xl" : "text-lg hover:underline"}`}>
              {p.label}
              <Count n={p.n} />
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm md:gap-4 md:self-center">
          {status}
          <Me user={user} demo={demo} />
        </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1480px] flex-1 px-2 pb-24 md:px-6 md:pb-8">
        {children}
      </main>
      <nav aria-label="Places" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {items.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            aria-current={p.on ? "page" : undefined}
            className={`flex min-h-14 flex-auto items-center justify-center whitespace-nowrap border-t-4 font-semibold ${places.length > 4 ? "text-xs" : "text-sm"} ${p.on ? "border-go text-ink" : "border-transparent text-mute"}`}
          >
            {p.label}
            <Count n={p.n} />
          </Link>
        ))}
      </nav>
    </div>
  );
}

const Count = ({ n }: { n: number }) =>
  n > 0 ? (
    <sup className="ml-1 font-sans text-xs font-semibold tabular-nums" aria-label={`${n} waiting`}>
      {n}
    </sup>
  ) : null;

export const Bolt = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
    <path d="M14 1 5 13.5h6L9.3 23 19 10h-6.5z" fill="currentColor" />
  </svg>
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
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap font-semibold [&::-webkit-details-marker]:hidden">
        {user.name}
        {demo && <span className="font-normal">· Demo<span className="hidden sm:inline"> data</span></span>}
        <svg viewBox="0 0 10 6" className="h-1.5 w-2.5" aria-hidden="true">
          <path d="M0 0h10L5 6z" fill="currentColor" />
        </svg>
      </summary>
      <div className="sheet absolute right-0 z-30 mt-1 grid w-56 gap-0.5 p-1.5 text-ink shadow-[0_6px_24px_rgb(23_24_26/0.35)]">
        {demo && <p className="px-3 py-2 text-xs text-mute">Demo data. The people and pages are made up.</p>}
        <a href={REPO} className="rounded-sm px-3 py-2.5 hover:bg-steel">
          Code on GitHub
        </a>
        <button onClick={() => signOut()} className="rounded-sm px-3 py-2.5 text-left hover:bg-steel">
          {demo ? "Switch person" : "Sign out"}
        </button>
      </div>
    </details>
  );
}
