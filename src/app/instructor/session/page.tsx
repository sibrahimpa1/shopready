import { SessionPlanner } from "@/components/session-planner";
import type { Estimates } from "@/lib/mastery";
import { requireRole } from "@/lib/session";
import { cohort, nextSession } from "@/lib/sessions";
import { users } from "@/lib/store";

export const metadata = { title: "Session" };

function nextWeekday(): string {
  const d = new Date();
  do d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() % 6 === 0);
  return d.toISOString().slice(0, 10);
}

export default async function Session() {
  await requireRole("instructor");
  // The planner only reads states and estimates, so the history stays on the server.
  const group = Object.fromEntries(Object.entries(cohort()).map(([id, est]) => [id, Object.fromEntries(Object.entries(est).map(([s, e]) => [s, { ...e, trail: [] }])) as unknown as Estimates]));
  const published = nextSession();
  return (
    <SessionPlanner
      key={published?.id ?? "new"}
      cohort={group}
      names={Object.fromEntries(users().filter((u) => u.role === "learner").map((u) => [u.id, u.name]))}
      published={published ?? null}
      firstDay={nextWeekday()}
    />
  );
}
