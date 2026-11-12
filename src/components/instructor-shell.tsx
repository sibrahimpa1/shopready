import Link from "next/link";
import { Inbox, Library, ShieldAlert } from "lucide-react";
import { DemoBar } from "./demo-bar";

export function InstructorShell({ children, active }: { children: React.ReactNode; active: "queue" | "materials" | "safety" }) {
  const items = [
    { k: "queue", href: "/instructor", label: "Learner questions", Icon: Inbox },
    { k: "materials", href: "/instructor/materials", label: "Approved materials", Icon: Library },
    { k: "safety", href: "/instructor/safety", label: "Supervised-only rules", Icon: ShieldAlert },
  ] as const;
  return (
    <>
      <DemoBar active="/instructor" />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[220px_1fr]">
        <aside className="flex gap-1 overflow-x-auto lg:flex-col">
          <p className="hidden px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400 lg:block">Instructor · J. Alvarez</p>
          {items.map(({ k, href, label, Icon }) => (
            <Link
              key={k}
              href={href}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                active === k ? "bg-white text-ink-900 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/60"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}
