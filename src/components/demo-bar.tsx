import Link from "next/link";
import { Zap } from "lucide-react";
import { SignOut } from "./sign-out";
import { aiEnabled, MODEL } from "@/lib/ai";

const VIEWS = [
  { href: "/learn", label: "Learner app", short: "Learner" },
  { href: "/instructor", label: "Instructor console", short: "Instructor" },
  { href: "/pilot", label: "Pilot readout", short: "Pilot" },
];

/** Thin bar above every screen that switches between the three demo views. */
export function DemoBar({ active }: { active?: "/learn" | "/instructor" | "/pilot" }) {
  const ai = aiEnabled();
  return (
    <div className="sticky top-0 z-30 bg-ink-900 text-white">
      <div className="hazard h-1" />
      <div className="mx-auto flex max-w-7xl items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm">
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-400 text-ink-900">
            <Zap className="h-4 w-4" strokeWidth={2.5} />
          </span>
          ShopReady
        </Link>
        <nav className="flex gap-1 rounded-lg bg-white/5 p-1">
          {VIEWS.map((v) => (
            <Link
              key={v.href}
              href={v.href}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition sm:px-3 ${
                active === v.href ? "bg-brand-400 text-ink-900" : "text-white/70 hover:text-white"
              }`}
            >
              <span className="hidden sm:inline">{v.label}</span>
              <span className="sm:hidden">{v.short}</span>
            </Link>
          ))}
        </nav>
        <SignOut />
        <span
          className={`hidden rounded-full px-2.5 py-1 text-xs font-medium sm:inline ${ai ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-white/70"}`}
          title={ai ? `Answers written by ${MODEL} from approved pages` : "No API key: answers are quoted straight from approved pages"}
        >
          {ai ? `AI mode · ${MODEL}` : "Offline mode · no API key"}
        </span>
      </div>
    </div>
  );
}
