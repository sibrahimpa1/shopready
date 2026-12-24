/** Practice results. A phone may send them hours later, twice, or against a page that has changed since. */
import { z } from "zod";
import { skillById, type SkillId } from "@/content/skills";
import { all, get, run, tx, type Row } from "./db";
import { estimateAll, type Attempt, type AttemptKind } from "./mastery";
import { grade, pageFor, Work, type Grade } from "./practice";
import { slipOf } from "./replay";
import { approvedPages, Conflict, logEvent, stillGood, userById } from "./store";

export const SyncOp = z.object({
  id: z.uuid(),
  at: z.iso.datetime(),
  page: z.string().max(10), // the page this rests on, and the version on the phone when it was done
  version: z.number().int().min(1),
  work: Work,
});
export type SyncOp = z.infer<typeof SyncOp>;

export interface SyncResult {
  id: string;
  status: "saved" | "known" | "stale" | "refused";
  grade?: Grade;
  note?: string;
}

const toAttempt = (r: Row): Attempt & { learnerId: string; page: string | null } => ({
  id: r.id as string,
  learnerId: r.learner_id as string,
  page: r.page_id as string | null,
  skill: r.skill as SkillId,
  kind: r.kind as AttemptKind,
  ref: r.ref as string,
  at: r.at as string,
  correct: r.correct === 1,
  assisted: r.assisted === 1,
  counts: r.state === "counted",
  detail: r.detail as string,
  ...(r.by_name ? { by: r.by_name as string } : {}),
});

export const attemptsOf = (learnerId: string) => all("SELECT * FROM attempts WHERE learner_id = ? AND state <> 'void' ORDER BY at", learnerId).map(toAttempt);
export const allAttempts = () => all("SELECT * FROM attempts WHERE state <> 'void' ORDER BY at").map(toAttempt);

const MAX_AGE = 90 * 86_400_000;

/** Store one result under the server's own grade. Each op stands alone: one bad one doesn't hold up the rest. */
export function saveAttempt(learnerId: string, op: SyncOp, now = Date.now()): SyncResult {
  return tx(() => {
    const work = JSON.stringify(op.work);
    const before = get("SELECT * FROM attempts WHERE id = ?", op.id);
    if (before) {
      if (before.learner_id !== learnerId || before.work !== work) return { id: op.id, status: "refused", note: "That id is taken." };
      return { id: op.id, status: "known", grade: gradeOf(before) };
    }
    if (op.page !== pageFor(op.work)) return { id: op.id, status: "refused", note: "That page doesn't go with this task." };
    if (now - Date.parse(op.at) > MAX_AGE) return { id: op.id, status: "refused", note: "Too old to count." };
    // A phone clock that runs ahead can't put practice in the future.
    const at = new Date(Math.min(now, Date.parse(op.at))).toISOString();
    const g = grade(op.work);
    const page = approvedPages().find((p) => p.id === op.page);
    const ref = op.work.kind === "item" ? g.ref : op.work.kind;
    const stale = !page || !stillGood(op.page, ref, op.version, page.version!);
    run(
      "INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)",
      op.id, learnerId, g.skill, op.work.kind, g.ref, work, op.page, op.version, at, new Date(now).toISOString(),
      g.correct ? 1 : 0, g.assisted ? 1 : 0, g.detail, stale ? "stale" : "counted",
    );
    if (!stale) return { id: op.id, status: "saved", grade: g };
    return { id: op.id, status: "stale", grade: g, note: page ? `Page ${op.page} changed since, so this one doesn't count.` : `Page ${op.page} was withdrawn, so this one doesn't count.` };
  });
}

/** An instructor saw it done, or not done. What they saw is written down either way. */
export function shopCheck(id: string, learnerId: string, skill: SkillId, passed: boolean, seen: string, by: string, now = Date.now()): void {
  tx(() => {
    const before = get("SELECT learner_id, skill FROM attempts WHERE id = ?", id);
    if (before) {
      if (before.learner_id !== learnerId || before.skill !== skill) throw new Conflict("That id is taken.");
      return;
    }
    const learner = userById(learnerId);
    if (learner?.role !== "learner") throw new Conflict("That learner isn't on the list.");
    const blocked = estimateAll(attemptsOf(learnerId), now)[skill].blockedBy;
    if (passed && blocked.length) throw new Conflict(`First: ${blocked.map((s) => skillById(s)!.name.toLowerCase()).join(" and ")}.`);
    const page = skillById(skill)!.page;
    const version = approvedPages().find((p) => p.id === page)?.version ?? null;
    const at = new Date(now).toISOString();
    run("INSERT INTO attempts VALUES (?,?,?,'shop','shop',?,?,?,?,?,?,0,?,'counted',?)", id, learnerId, skill, JSON.stringify({ seen }), page, version, at, at, passed ? 1 : 0, seen, by);
    logEvent(by, passed ? "shop_passed" : "shop_missed", `${skillById(skill)!.name}, ${learner.name}`);
  });
}

/** Take a shop check back. Only the instructor who made it, and only the same day. */
export function undoShopCheck(id: string, by: string, now = Date.now()): void {
  tx(() => {
    const r = get("SELECT * FROM attempts WHERE id = ? AND kind = 'shop' AND state <> 'void'", id);
    if (!r) throw new Conflict("That check isn't there any more.");
    if (r.by_name !== by) throw new Conflict(`Only ${r.by_name} can take this back.`);
    if (now - Date.parse(r.at as string) > 86_400_000) throw new Conflict("It's too late to take this back. Record a new check instead.");
    run("UPDATE attempts SET state = 'void' WHERE id = ?", id);
    logEvent(by, "shop_undone", `${skillById(r.skill as string)!.name}, ${userById(r.learner_id as string)?.name}`);
  });
}

const gradeOf = (r: Row): Grade => ({ skill: r.skill as SkillId, ref: r.ref as string, correct: r.correct === 1, assisted: r.assisted === 1, detail: r.detail as string });

export interface Recorded {
  id: string;
  learner: string;
  skill: SkillId;
  at: string;
  work: Work;
  same: { id: string; learner: string }[]; // others whose latest slip on this task was the same one
}

/** One bench attempt with everything done in it. Questions and shop checks have no steps to show. */
export function recorded(id: string, now = Date.now()): Recorded | null {
  const r = get("SELECT a.*, u.name FROM attempts a JOIN users u ON u.id = a.learner_id WHERE a.id = ? AND a.state <> 'void' AND a.kind NOT IN ('item', 'shop')", id);
  if (!r) return null;
  const work = JSON.parse(r.work as string) as Work;
  const slip = slipOf(work);
  const latest = new Map<string, Recorded["same"][number]>();
  if (slip)
    for (const o of all(
      "SELECT a.id, a.learner_id, a.work, u.name FROM attempts a JOIN users u ON u.id = a.learner_id WHERE a.kind = ? AND a.correct = 0 AND a.state <> 'void' AND a.learner_id <> ? AND a.at >= ? ORDER BY a.at",
      r.kind as string, r.learner_id as string, new Date(now - 30 * 86_400_000).toISOString(),
    ))
      if (slipOf(JSON.parse(o.work as string) as Work) === slip) latest.set(o.learner_id as string, { id: o.id as string, learner: o.name as string });
  return { id, learner: r.name as string, skill: r.skill as SkillId, at: r.at as string, work, same: [...latest.values()].reverse() };
}
