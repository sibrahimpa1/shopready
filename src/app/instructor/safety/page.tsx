import { ShieldAlert } from "lucide-react";
import { InstructorShell } from "@/components/instructor-shell";
import { SAFETY_RULES } from "@/lib/safety";
import { requireRole } from "@/lib/session";

export default async function SafetyRules() {
  await requireRole("instructor");
  return (
    <InstructorShell active="safety">
      <h2 className="text-lg font-bold">Supervised-only rules</h2>
      <p className="mb-4 mt-1 max-w-3xl text-sm text-slate-600">
        These rules run in code before the tutor searches anything or calls a model. A matching question gets the instructor-written
        guidance below and shows up in your queue. A model cannot override them, and changing them is a code change your team reviews.
      </p>
      <div className="grid gap-3 lg:grid-cols-3">
        {SAFETY_RULES.map((r) => (
          <div key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4 text-red-600" /> {r.label}
            </p>
            <p className="mt-2 text-sm text-slate-700">{r.guidance}</p>
            <p className="mt-3 text-xs text-slate-500">
              Cites page {r.cite} · {r.patterns.length} trigger pattern{r.patterns.length === 1 ? "" : "s"}
            </p>
            <details className="mt-2 text-xs text-slate-500">
              <summary className="cursor-pointer">Show patterns</summary>
              <ul className="mt-1 space-y-1 font-mono">
                {r.patterns.map((p) => (
                  <li key={p.source} className="break-all">
                    {p.source}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        ))}
      </div>
    </InstructorShell>
  );
}
