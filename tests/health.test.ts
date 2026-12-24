import { beforeEach, expect, it } from "vitest";
import { SKILLS } from "@/content/skills";
import { health } from "@/lib/health";
import { memory } from "@/lib/mastery";
import { cohort, readyOver } from "@/lib/sessions";
import { freshApp } from "./helpers/app";

beforeEach(() => {
  freshApp();
});

it("adds up to the board", () => {
  const group = cohort();
  const h = health(group);
  const cells = Object.values(group).flatMap((e) => Object.values(e));
  expect(h.total).toBe(cells.length);
  expect(Object.values(h.counts).reduce((a, b) => a + b)).toBe(h.total);
  expect(h.ready).toBe(cells.filter((c) => c.state === "ready").length);
  expect(h.score).toBe(Math.round((100 * h.ready) / h.total));
});

it("puts the skill that moves most first, and only counts people who can work on it", () => {
  const group = cohort();
  const { fixes } = health(group);
  const weight = fixes.map((f) => f.reach);
  expect(weight).toEqual([...weight].sort((a, b) => b - a));
  for (const f of fixes) expect(f.reach).toBe(f.learners.length + f.opens);
  for (const f of fixes) for (const l of f.learners) expect(["due", "learning", "new"]).toContain(group[l][f.skill].state);
  // Everyone at the very start: only the two skills without prerequisites can be worked on.
  const none = Object.fromEntries(Object.entries(group).map(([id, est]) => [id, Object.fromEntries(SKILLS.map((s) => [s.id, { ...est[s.id], state: s.needs.length ? "locked" : "new", blockedBy: s.needs, trail: [] }]))])) as unknown as typeof group;
  expect(health(none).fixes.map((f) => f.skill).sort()).toEqual(["e-safe", "p-safe"]);
  expect(health(none).score).toBe(0);
  expect(health({}).score).toBe(0);
});

it("the history ends on today's number", () => {
  const days = readyOver(14);
  expect(days).toHaveLength(14);
  expect(days.at(-1)!.ready).toBe(health(cohort()).ready);
});

it("the memory curve ends on today's estimate", () => {
  const now = Date.now();
  for (const e of Object.values(Object.values(cohort(now))[0])) {
    const line = memory(e, now);
    expect(line.length).toBe(e.trail.length ? e.trail.length * 2 + 1 : 0);
    if (line.length) expect(line.at(-1)!.p).toBe(e.p);
    for (const { p } of line) expect(p).toBeGreaterThanOrEqual(0);
  }
});
