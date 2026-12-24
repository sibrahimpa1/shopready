import { pilotReadout } from "@/lib/pilot";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Results" };

const pct = (n: number) => `${Math.round(n)}%`;

export default async function Results() {
  await requireRole("instructor");
  const { last, pilot, effectSize, usage } = pilotReadout();
  const items = pilot.items.map((it, i) => ({ ...it, last: last.items[i] })).sort((a, b) => a.post - b.post);
  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[8fr_4fr]">
      <section className="sheet p-5 md:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h1 className="sign text-xl">Quiz, before and after</h1>
          <p className="text-sm text-mute">Sample scores</p>
        </div>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <Key colour="#ff7a1a" text={`This cohort, ${pilot.n} learners`} />
          <Key colour="#7d8083" text={`Last intake, ${last.n} learners, no app`} />
        </p>
        <table className="mt-4 w-full">
          <thead className="text-left text-sm text-mute">
            <tr>
              <th className="w-[38%] pb-2 font-medium sm:w-[32%]">Topic</th>
              <th className="pb-2 font-medium">Right before → after</th>
              <th className="w-14 pb-2 text-right font-medium">After</th>
              <th className="hidden w-16 pb-2 text-right font-medium sm:table-cell">Page</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-t border-line">
                <td className="py-2.5 pr-3 leading-snug">{it.topic}</td>
                <td className="py-2.5">
                  <Range from={it.pre} to={it.post} colour="#ff7a1a" />
                  <Range from={it.last.pre} to={it.last.post} colour="#7d8083" />
                </td>
                <td className="text-right tabular-nums">
                  <span className="block font-semibold">{pct(it.post)}</span>
                  <span className="block text-sm text-mute">{pct(it.last.post)}</span>
                </td>
                <td className="hidden text-right text-sm text-mute sm:table-cell">{it.page}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="grid gap-2 md:gap-3">
        <section className="sheet p-5 md:p-7">
          <h2 className="sign text-xl">Cohort against last intake</h2>
          <table className="mt-3 w-full tabular-nums">
            <thead className="text-right text-sm text-mute">
              <tr>
                <th />
                <th className="font-medium">This</th>
                <th className="font-medium">Last</th>
              </tr>
            </thead>
            <tbody className="text-right">
              {[
                ["Before", pct(pilot.pre), pct(last.pre)],
                ["After", pct(pilot.post), pct(last.post)],
                ["Share of the gap closed", pct(pilot.normGain * 100), pct(last.normGain * 100)],
              ].map(([k, a, b]) => (
                <tr key={k} className="border-t border-line">
                  <th className="py-2 text-left font-normal">{k}</th>
                  <td className="font-semibold">{a}</td>
                  <td>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-mute">Effect size {effectSize.toFixed(1)} (Cohen&apos;s d on the gain)</p>
        </section>
        <section className="sheet p-5 md:p-7">
          <h2 className="sign text-xl">Questions so far</h2>
          <dl className="mt-3">
            {[
              ["Asked", usage.asked],
              ["Answered from a page", usage.answered],
              ["Sent to an instructor", usage.escalated],
              ["Stopped, supervised-only", usage.safetyGates],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between border-t border-line py-2">
                <dt>{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

const Key = ({ colour, text }: { colour: string; text: string }) => (
  <span className="flex items-center gap-2">
    <svg viewBox="0 0 24 8" className="h-2 w-6" aria-hidden="true">
      <path d="M2 4h18" stroke={colour} strokeWidth="3" />
      <circle cx="20" cy="4" r="4" fill={colour} />
    </svg>
    {text}
  </span>
);

function Range({ from, to, colour }: { from: number; to: number; colour: string }) {
  return (
    <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="block h-3 w-full overflow-visible" role="img" aria-label={`${pct(from)} to ${pct(to)}`}>
      <path d="M0 5h100" stroke="#f0f0ee" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d={`M${from} 5H${to}`} stroke={colour} strokeWidth="3" vectorEffect="non-scaling-stroke" />
      <path d={`M${to} 5h0.01`} stroke={colour} strokeWidth="10" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
