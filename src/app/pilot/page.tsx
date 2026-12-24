import { ClipboardList, Info } from "lucide-react";
import { DemoBar } from "@/components/demo-bar";
import { pilotReadout } from "@/lib/pilot";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// Validated categorical pair (dataviz validator: lightness, chroma, CVD, contrast all pass).
const LAST = "#3b74c4";
const PILOT = "#c27e00";

const ACADEMY = process.env.ACADEMY_NAME || "the academy";
const f0 = (n: number) => Math.round(n).toString();

export default async function PilotPage() {
  await requireRole("instructor");
  const r = pilotReadout();
  const { last, pilot } = r;
  const tiles = [
    { v: `${f0(pilot.post)}%`, l: "Pilot cohort post-quiz", s: `last intake ${f0(last.post)}%` },
    { v: `+${f0(pilot.gain)} pts`, l: "Average gain, pre to post", s: `last intake +${f0(last.gain)} pts` },
    { v: pilot.normGain.toFixed(2), l: "Normalised gain", s: `last intake ${last.normGain.toFixed(2)}` },
    { v: r.effectSize.toFixed(1), l: "Effect size of the extra gain", s: "Cohen's d, pooled" },
  ];
  return (
    <>
      <DemoBar active="/pilot" />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Pilot readout</h1>
            <p className="text-sm text-slate-600">
              One module pair (E2 switch loop + P1 sink drain), one cohort. Same 8-question quiz before and after, compared with the last intake
              that had no tutor.
            </p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
            <Info className="h-3.5 w-3.5" /> Quiz scores are sample data · usage numbers are live
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.l} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p className="text-3xl font-extrabold tracking-tight">{t.v}</p>
              <p className="text-sm font-medium text-slate-700">{t.l}</p>
              <p className="text-xs text-slate-500">{t.s}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="font-bold">Post-quiz, % correct by topic</h2>
              <div className="ml-auto flex gap-4 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: LAST }} /> Last intake (n={last.n}, no tutor)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PILOT }} /> Pilot cohort (n={pilot.n}, ShopReady)
                </span>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {pilot.items.map((it, i) => {
                const prev = last.items[i];
                return (
                  <div key={it.id} className="group relative grid grid-cols-[minmax(0,180px)_1fr] items-center gap-3">
                    <p className="truncate text-xs text-slate-700" title={it.topic}>
                      {it.topic}
                    </p>
                    <div className="space-y-[2px]">
                      {[
                        { v: prev.post, c: LAST },
                        { v: it.post, c: PILOT },
                      ].map((b, k) => (
                        <div key={k} className="h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(b.v, 1)}%`, background: b.c }} />
                      ))}
                    </div>
                    <div className="pointer-events-none absolute right-0 top-0 z-10 hidden rounded-lg bg-ink-900 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block">
                      <p className="font-semibold">{it.topic}</p>
                      <p>
                        Last intake {f0(prev.pre)}% → {f0(prev.post)}%
                      </p>
                      <p>
                        Pilot {f0(it.pre)}% → {f0(it.post)}% · page {it.page}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div className="grid grid-cols-[minmax(0,180px)_1fr] gap-3 text-[10px] text-slate-400">
                <span />
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-slate-500">Table view</summary>
              <table className="mt-2 w-full text-xs">
                <thead className="text-left text-slate-500">
                  <tr>
                    <th className="py-1">Topic</th>
                    <th>Page</th>
                    <th className="text-right">Last pre</th>
                    <th className="text-right">Last post</th>
                    <th className="text-right">Pilot pre</th>
                    <th className="text-right">Pilot post</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pilot.items.map((it, i) => (
                    <tr key={it.id}>
                      <td className="py-1">{it.topic}</td>
                      <td>{it.page}</td>
                      <td className="text-right">{f0(last.items[i].pre)}%</td>
                      <td className="text-right">{f0(last.items[i].post)}%</td>
                      <td className="text-right">{f0(it.pre)}%</td>
                      <td className="text-right">{f0(it.post)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>

          <div className="space-y-5">
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h2 className="font-bold">How the tutor was used</h2>
              <p className="text-xs text-slate-500">Live from this demo&apos;s store</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {[
                  ["Questions asked", r.usage.asked],
                  ["Answered with a cited page", r.usage.answered],
                  ["Sent to an instructor", r.usage.escalated],
                  ["Supervised-only stops", r.usage.safetyGates],
                  ["Practice checks run", r.usage.activities],
                  ["Instructor answers given", r.usage.answeredEscalations],
                ].map(([l, v]) => (
                  <div key={l as string} className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs text-slate-500">{l}</dt>
                    <dd className="text-xl font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="rounded-2xl bg-ink-900 p-5 text-white">
              <h2 className="flex items-center gap-2 font-bold">
                <ClipboardList className="h-4 w-4 text-brand-400" /> What the pilot needs from {ACADEMY}
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-white/80">
                <li>• Approved handouts and slides for one electrical and one plumbing module</li>
                <li>• The current pre/post quiz, and last intake&apos;s scores for the same quiz</li>
                <li>• About {r.instructorHoursPerWeek} instructor hours a week: approve pages, answer the queue</li>
                <li>• One cohort, one term; success = higher normalised gain than last intake, and fewer basic questions on the shop floor</li>
              </ul>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
