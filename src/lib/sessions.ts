/** Published shop sessions. */
import { randomUUID } from "node:crypto";
import { skillById, type SkillId } from "@/content/skills";
import { allAttempts } from "./attempts";
import { dayOf } from "./dates";
import { all, get, run, tx } from "./db";
import { estimateAll, type Estimates } from "./mastery";
import { checkPlan, type Plan, type Setup } from "./planner";
import { Conflict, logEvent, userById, users } from "./store";

export interface ShopSession {
  id: string;
  heldOn: string; // YYYY-MM-DD
  setup: Setup;
  plan: Plan;
  by: string;
  at: string;
}

export function cohort(now = Date.now()): Record<string, Estimates> {
  const attempts = allAttempts();
  return Object.fromEntries(users().filter((u) => u.role === "learner").map((u) => [u.id, estimateAll(attempts.filter((a) => a.learnerId === u.id), now)]));
}

export function nextWeekday(now = Date.now()): string {
  const d = new Date(now);
  d.setHours(12); // clear of the hour the clocks change
  do d.setDate(d.getDate() + 1);
  while (d.getDay() % 6 === 0);
  return dayOf(d.getTime());
}

/** How many skills were ready at the end of each of the last days, today last. */
export function readyOver(days: number, now = Date.now()): { at: string; ready: number }[] {
  const attempts = allAttempts();
  const learners = users().filter((u) => u.role === "learner").map((u) => attempts.filter((a) => a.learnerId === u.id));
  return Array.from({ length: days }, (_, i) => {
    const t = now - (days - 1 - i) * 86_400_000;
    // Today counts everything: a phone's clock can be a little ahead.
    const then = i === days - 1 ? learners : learners.map((mine) => mine.filter((a) => Date.parse(a.at) <= t));
    return { at: dayOf(t), ready: then.reduce((n, mine) => n + Object.values(estimateAll(mine, t)).filter((e) => e.state === "ready").length, 0) };
  });
}

export function nextSession(now = Date.now()): ShopSession | undefined {
  const r = get("SELECT * FROM shop_sessions WHERE state = 'published' AND held_on >= ? ORDER BY held_on LIMIT 1", dayOf(now));
  return r && { id: r.id as string, heldOn: r.held_on as string, setup: JSON.parse(r.setup as string), plan: JSON.parse(r.plan as string), by: r.published_by as string, at: r.published_at as string };
}

/**
 * One published plan per day. `replaces` is the plan the instructor was looking at, so two people can't overwrite each other.
 * `moves` is a plan on another day that this one takes the place of.
 */
export function publishSession(input: { heldOn: string; setup: Setup; plan: Plan; replaces: string | null; moves?: string }, by: string, now = Date.now()): ShopSession {
  return tx(() => {
    if (input.heldOn < dayOf(now)) throw new Conflict("That day has passed.");
    const there = get("SELECT id, published_by FROM shop_sessions WHERE state = 'published' AND held_on = ?", input.heldOn);
    if ((there?.id ?? null) !== input.replaces && there) throw new Conflict(`${there.published_by} already published a plan for that day.`);
    const check = checkPlan(input.plan, cohort(now), input.setup, (id) => userById(id)?.name ?? id);
    if (check.problems.length) throw new Conflict(check.problems[0]);
    if (!input.plan.blocks.some((b) => b.length)) throw new Conflict("There is nobody in the plan.");
    if (there) run("UPDATE shop_sessions SET state = 'replaced' WHERE id = ?", there.id as string);
    if (input.moves && !run("UPDATE shop_sessions SET state = 'replaced' WHERE id = ? AND state = 'published'", input.moves)) throw new Conflict("The session you were moving has changed. Look at it again.");
    const id = randomUUID();
    run("INSERT INTO shop_sessions VALUES (?,?,?,?,?,?,'published')", id, input.heldOn, JSON.stringify(input.setup), JSON.stringify(input.plan), by, new Date(now).toISOString());
    logEvent(by, "session_published", input.heldOn);
    return { id, heldOn: input.heldOn, setup: input.setup, plan: input.plan, by, at: new Date(now).toISOString() };
  });
}

export function cancelSession(id: string, by: string): boolean {
  return tx(() => {
    const r = all("SELECT held_on FROM shop_sessions WHERE id = ? AND state = 'published'", id)[0];
    if (!r) return false;
    run("UPDATE shop_sessions SET state = 'cancelled' WHERE id = ?", id);
    logEvent(by, "session_cancelled", r.held_on as string);
    return true;
  });
}

/** One learner's own part of the next session. */
export function mySession(learnerId: string, now = Date.now()): { heldOn: string; blocks: { name: string; skill: SkillId | null }[] } | null {
  const s = nextSession(now);
  if (!s || s.setup.absent.includes(learnerId)) return null;
  const blocks = s.plan.blocks.map((b) => {
    const mine = b.find((x) => x.seats.some((y) => y.learner === learnerId));
    return { skill: mine?.skill ?? null, name: mine ? skillById(mine.skill)!.name : "Open practice" };
  });
  return blocks.some((b) => b.skill) ? { heldOn: s.heldOn, blocks } : null;
}
