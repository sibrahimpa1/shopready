import { ChartColumn, ListChecks, MessageCircleQuestionMark } from "lucide-react";
import { Ring } from "@/components/charts";
import { CardHead, PageHead } from "@/components/ui";
import { pilotReadout } from "@/lib/pilot";
import { requireRole } from "@/lib/session";

export const metadata = { title: "Results" };

const pct = (n: number) => `${Math.round(n)}%`;

export default async function Results() {
  await requireRole("instructor");
  const { last, pilot, effectSize, usage } = pilotReadout();
  const topics = pilot.items.map((it, i) => ({ ...it, last: last.items[i] })).sort((a, b) => a.post - b.post);
  const other = Math.max(0, usage.asked - usage.answered - usage.escalated - usage.safetyGates);
  const asked = [
    { value: usage.answered, colour: "brand", dot: "#c2410c", label: "Answered from a page" },
    { value: usage.escalated, colour: "#fbbf24", dot: "#fbbf24", label: "Sent to an instructor" },
    { value: usage.safetyGates, colour: "#e0607e", dot: "#e0607e", label: "Stopped, supervised-only" },
    ...(other ? [{ value: other, colour: "#e2d8cd", dot: "#e2d8cd", label: "Other" }] : []),
  ];
  return (
    <>
      <PageHead title="Results" note="Quiz before and after, sample scores" />
      <div className="grid gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-[1.25fr_1fr_1.25fr]">
        <section className="card-hero pad flex flex-col">
          <h2 className="text-base font-medium">Share of the gap closed</h2>
          <p className="mt-2 text-[44px] font-semibold leading-none tracking-[-0.05em]">{pct(pilot.normGain * 100)}</p>
          <div className="mt-auto grid gap-2.5 pt-6 text-sm">
            <Gap name="This cohort" value={pilot.normGain * 100} />
            <Gap name="Last intake" value={last.normGain * 100} quiet />
          </div>
        </section>
        <section className="card pad">
          <CardHead icon={<ChartColumn size={13} />} title="Average score" />
          <div className="mt-4 grid h-36 grid-cols-2 gap-6">
            {(
              [
                ["Last intake", last.pre, last.post, true],
                ["This cohort", pilot.pre, pilot.post, false],
              ] as const
            ).map(([name, before, after, quiet]) => (
              <div key={name} className="flex flex-col" role="img" aria-label={`${name}: ${pct(before)} before, ${pct(after)} after`}>
                <div className="flex flex-1 items-end justify-center gap-2">
                  <Column value={before} className={quiet ? "bg-[#e2d8cd]" : "bg-[#f3b58c]"} />
                  <Column value={after} className={quiet ? "bg-[#a1958a]" : "bg-(image:--brand)"} />
                </div>
                <p className="mt-2 text-center text-xs font-medium text-mute">{name}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-mute">Effect size {effectSize.toFixed(1)}, Cohen&apos;s d on the gain</p>
        </section>
        <section className="card pad md:max-xl:col-span-2">
          <CardHead icon={<MessageCircleQuestionMark size={13} />} title="Questions so far" />
          <div className="mt-4 flex items-center gap-5">
            <Ring size={124} width={14} slices={asked} label={`${usage.asked} questions asked`}>
              <p className="text-2xl font-semibold tracking-[-0.04em]">{usage.asked}</p>
              <p className="text-xs text-mute">asked</p>
            </Ring>
            <dl className="grid min-w-0 flex-1 gap-2.5">
              {asked.map((a) => (
                <div key={a.label} className="flex items-center gap-2.5">
                  <dt className="flex flex-1 items-center gap-2.5 text-sm leading-snug text-mute">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a.dot }} />
                    {a.label}
                  </dt>
                  <dd className="font-semibold tabular-nums">{a.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
      <section className="card pad">
        <CardHead icon={<ListChecks size={13} />} title="By topic" note="Weakest first">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute">
            <li className="flex items-center gap-2">
              <span className="h-2.5 w-6 rounded-full bg-(image:--brand)" /> This cohort, {pilot.n} learners
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2.5 w-6 rounded-full bg-[#cfc2b4]" /> Last intake, {last.n} learners, no app
            </li>
          </ul>
        </CardHead>
        <table className="mt-4 w-full">
          <thead className="text-left text-sm text-mute">
            <tr>
              <th className="w-[36%] pb-2 font-medium lg:w-[30%]">Topic</th>
              <th className="pb-2 font-medium">Before to after</th>
              <th className="w-16 pb-2 text-right font-medium">After</th>
              <th className="hidden w-20 pb-2 text-right font-medium sm:table-cell">Page</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((it) => (
              <tr key={it.id} className="row-hover border-t border-line">
                <td className="py-3 pr-4 font-semibold leading-snug">{it.topic}</td>
                <td className="py-3">
                  <Range from={it.pre} to={it.post} />
                  <Range from={it.last.pre} to={it.last.post} quiet />
                </td>
                <td className="text-right tabular-nums">
                  <span className="block font-semibold">{pct(it.post)}</span>
                  <span className="block text-sm text-mute">{pct(it.last.post)}</span>
                </td>
                <td className="hidden text-right sm:table-cell">
                  <span className="badge">{it.page}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

const Gap = ({ name, value, quiet }: { name: string; value: number; quiet?: boolean }) => (
  <div>
    <p className="flex justify-between font-medium">
      <span>{name}</span>
      <span className="tabular-nums">{pct(value)}</span>
    </p>
    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-white/20">
      <span className={`block h-full rounded-full ${quiet ? "bg-white/55" : "bg-white"}`} style={{ width: `${value}%` }} />
    </span>
  </div>
);

const Column = ({ value, className }: { value: number; className: string }) => (
  <span className="flex h-full w-10 flex-col justify-end text-center text-xs font-semibold tabular-nums">
    {pct(value)}
    <span className={`mt-1 block rounded-t-[8px] rounded-b-[3px] ${className}`} style={{ height: `${value * 0.82}%` }} />
  </span>
);

function Range({ from, to, quiet }: { from: number; to: number; quiet?: boolean }) {
  return (
    <span className="relative my-1.5 block h-2 rounded-full bg-[#f4efe9]" role="img" aria-label={`${pct(from)} to ${pct(to)}`}>
      <span className={`absolute inset-y-0 rounded-full ${quiet ? "bg-[#cfc2b4]" : "bg-(image:--brand)"}`} style={{ left: `${from}%`, width: `${Math.max(to - from, 1)}%` }} />
    </span>
  );
}
