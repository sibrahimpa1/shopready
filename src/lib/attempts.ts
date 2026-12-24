/** Practice results. A phone may send them hours later, twice, or against a page that has changed since. */
import { z } from "zod";
import type { SkillId } from "@/content/skills";
import { all, get, run, tx, type Row } from "./db";
import type { Attempt, AttemptKind } from "./mastery";
import { grade, pageFor, Work, type Grade } from "./practice";
import { approvedPages } from "./store";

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
    const stale = !page || page.version !== op.version;
    run(
      "INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)",
      op.id, learnerId, g.skill, op.work.kind, g.ref, work, op.page, op.version, at, new Date(now).toISOString(),
      g.correct ? 1 : 0, g.assisted ? 1 : 0, g.detail, stale ? "stale" : "counted",
    );
    if (!stale) return { id: op.id, status: "saved", grade: g };
    return { id: op.id, status: "stale", grade: g, note: page ? `Page ${op.page} changed since, so this one doesn't count.` : `Page ${op.page} was withdrawn, so this one doesn't count.` };
  });
}

const gradeOf = (r: Row): Grade => ({ skill: r.skill as SkillId, ref: r.ref as string, correct: r.correct === 1, assisted: r.assisted === 1, detail: r.detail as string });
