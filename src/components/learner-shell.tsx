import Link from "next/link";
import { Home, MessageCircleQuestion, Wrench } from "lucide-react";
import { DemoBar } from "./demo-bar";
import { NetworkBadge } from "./network-badge";
import { SwRegister } from "./sw-register";

/** Phone-sized frame for the learner app. Full screen on a phone, framed on desktop. */
export function LearnerShell({
  children,
  title,
  tab,
  back,
}: {
  children: React.ReactNode;
  title: string;
  tab: "home" | "ask" | "practice";
  back?: string;
}) {
  return (
    <>
      <DemoBar active="/learn" />
      <SwRegister />
      <div className="flex justify-center sm:py-8">
        <div className="relative flex h-[calc(100dvh-52px)] w-full flex-col overflow-hidden bg-white sm:h-[820px] sm:w-[400px] sm:rounded-[2.2rem] sm:border-[10px] sm:border-ink-900 sm:shadow-2xl">
          <header className="flex items-center gap-2 border-b border-slate-100 bg-white px-4 py-3">
            {back && (
              <Link href={back} className="-ml-1 rounded-full px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100" aria-label="Back">
                ‹
              </Link>
            )}
            <h1 className="truncate text-[15px] font-bold">{title}</h1>
            <NetworkBadge />
          </header>
          <main className="flex-1 overflow-y-auto">{children}</main>
          <nav className="grid grid-cols-3 border-t border-slate-100 bg-white text-[11px] font-medium text-slate-500">
            {[
              { k: "home", href: "/learn", label: "Home", Icon: Home },
              { k: "ask", href: "/learn/ask", label: "Ask tutor", Icon: MessageCircleQuestion },
              { k: "practice", href: "/learn/practice/switch-loop", label: "Practice", Icon: Wrench },
            ].map(({ k, href, label, Icon }) => (
              <Link key={k} href={href} className={`flex flex-col items-center gap-0.5 py-2.5 ${tab === k ? "text-ink-900" : ""}`}>
                <Icon className={`h-5 w-5 ${tab === k ? "text-brand-600" : ""}`} />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </>
  );
}
