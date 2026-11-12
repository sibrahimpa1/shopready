import Link from "next/link";
import { ArrowRight, BookCheck, Inbox, LineChart, ShieldAlert, Smartphone, WifiOff } from "lucide-react";
import { DemoBar } from "@/components/demo-bar";

export default function Home() {
  return (
    <>
      <DemoBar />
      <main className="mx-auto max-w-6xl px-4 pb-16">
        <section className="grid items-center gap-10 py-14 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
              Pilot prototype · electrical &amp; plumbing beginners
            </p>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Walk into the first shop session already knowing the parts and the safety steps.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">
              ShopReady is a phone tutor that answers only from your instructors&apos; approved materials and cites the page. It checks
              two beginner practice tasks, keeps live electrical work, gas and torches supervised-only by a rule in code, and sends
              anything it can&apos;t back up to an instructor instead of guessing.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/learn" className="inline-flex items-center gap-2 rounded-xl bg-ink-900 px-5 py-3 font-semibold text-white hover:bg-ink-700">
                Open the learner app <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/instructor" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold ring-1 ring-slate-200 hover:ring-slate-300">
                Instructor console
              </Link>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { Icon: BookCheck, t: "Approved pages only", d: "Retrieval runs over instructor-approved pages. Drafts are invisible to the tutor until approved." },
              { Icon: Inbox, t: "Can't back it? Instructor.", d: "No approved source means no answer: the question lands in the instructor queue." },
              { Icon: ShieldAlert, t: "Supervised-only in code", d: "Live circuits, gas and hot work are stopped before any model is called." },
              { Icon: WifiOff, t: "Works with weak signal", d: "Lessons and practice tasks are cached on the phone for the shop floor." },
            ].map(({ Icon, t, d }) => (
              <div key={t} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <Icon className="h-5 w-5 text-brand-600" />
                <p className="mt-3 font-semibold">{t}</p>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            { href: "/learn", Icon: Smartphone, t: "Learner app", d: "Ask the tutor, read cited lessons, label a switch loop, build a sink drain." },
            { href: "/instructor", Icon: Inbox, t: "Instructor console", d: "Answer escalated questions, approve or reject material, see the supervised-only rules." },
            { href: "/pilot", Icon: LineChart, t: "Pilot readout", d: "Pre and post quiz against the last intake, plus how the tutor was used." },
          ].map(({ href, Icon, t, d }) => (
            <Link key={href} href={href} className="group rounded-2xl bg-ink-900 p-6 text-white transition hover:-translate-y-0.5">
              <Icon className="h-6 w-6 text-brand-400" />
              <p className="mt-4 text-lg font-bold">{t}</p>
              <p className="mt-1 text-sm text-white/70">{d}</p>
              <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-400">
                Open <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </p>
            </Link>
          ))}
        </section>

        <p className="mt-10 text-center text-xs text-slate-500">
          Demo content: the lesson pages are sample material written for this prototype and marked as reviewed by a fictional instructor.
          A pilot loads the academy&apos;s own approved materials.
        </p>
      </main>
    </>
  );
}
