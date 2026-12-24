/**
 * Changing a page that people have already learned from. A revision waits as a draft
 * while the approved version stays live. Before approving, the reviewer sees what rests
 * on the page: answers given, practice results and permits. Approval settles all of it at once.
 */
import { ITEMS } from "@/content/items";
import type { LessonPage } from "@/content/lessons";
import { SKILLS, skillById } from "@/content/skills";
import { all, get, run, tx } from "./db";
import { dayOf } from "./dates";
import { wordDiff, type Piece } from "./diff";
import { activePermits, PERMIT_TASKS } from "./permits";
import { pageFor, TASK_SKILL, type Work } from "./practice";
import { SAFETY_RULES } from "./safety";
import { approvedPages, Conflict, logEvent, pageById, pageVersion, userById } from "./store";
import { toSentences } from "./paragraphs";
import { askTutor, type TutorOutcome } from "./tutor";

export const TASK_NAMES: Record<keyof typeof TASK_SKILL, string> = {
  label: "Label a switch loop",
  loop: "Wire a switch loop",
  "loop-fault": "Find the wiring fault",
  drain: "Build a sink drain",
  "drain-fault": "Find the drain fault",
};
const TASK_KINDS = Object.keys(TASK_SKILL) as (keyof typeof TASK_SKILL)[];
const taskPage = (k: (typeof TASK_KINDS)[number]) => pageFor({ kind: k } as Work);

export const statesSafetyRule = (pageId: string) => SAFETY_RULES.some((r) => r.cite === pageId);

const sentences = (page: Pick<LessonPage, "body">) => page.body.flatMap(toSentences);
const straight = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
const STRICT = /supervised|never|do not|don't|must|only|stop|instructor/i;

/** On a page that states a safety rule, every such sentence has to survive word for word. Adding is fine. */
export function loosened(before: Pick<LessonPage, "body">, after: Pick<LessonPage, "body">): string[] {
  const kept = new Set(sentences(after).map(straight));
  return sentences(before).filter((s) => STRICT.test(straight(s)) && !kept.has(straight(s)));
}

export function draftOf(pageId: string): (LessonPage & { author: string }) | undefined {
  const r = get("SELECT version, author FROM page_versions WHERE page_id = ? AND status = 'pending'", pageId);
  return r && { ...pageVersion(pageId, Number(r.version))!, author: r.author as string };
}

/** Save a draft of a new version. `base` and `draft` say what the writer was looking at. */
export function propose(pageId: string, input: { base: number; draft: number | null; title: string; body: string[] }, by: string): LessonPage {
  return tx(() => {
    if (input.body.length === 0) throw new Conflict("A page needs at least a paragraph.");
    const live = pageById(pageId);
    if (!live || live.status !== "approved") throw new Conflict("Only an approved page can be revised.");
    const there = draftOf(pageId);
    if (live.version !== input.base) throw new Conflict("This page changed while you were writing. Copy your text and open it again.");
    if ((there?.version ?? null) !== input.draft) throw new Conflict(there ? `${there.author} saved a draft of this page meanwhile.` : "That draft is no longer open.");
    if (live.title === input.title && JSON.stringify(live.body) === JSON.stringify(input.body)) throw new Conflict("Nothing changed.");
    if (statesSafetyRule(pageId)) {
      const gone = loosened(live, input);
      if (gone.length) throw new Conflict(`This page states a supervised-only rule. Keep this sentence as it is: "${gone[0]}"`);
    }
    if (there) run("UPDATE page_versions SET status = 'superseded' WHERE page_id = ? AND version = ?", pageId, there.version!);
    const v = Number(get("SELECT MAX(version) AS v FROM page_versions WHERE page_id = ?", pageId)!.v) + 1;
    run(
      "INSERT INTO page_versions (page_id, version, title, body, status, source, author, created_at) VALUES (?,?,?,?,'pending',?,?,?)",
      pageId, v, input.title, JSON.stringify(input.body), `Revised by ${by}`, by, new Date().toISOString(),
    );
    logEvent(by, "page_revised", pageId);
    return pageVersion(pageId, v)!;
  });
}

export interface AnswerImpact {
  id: string;
  learner: string;
  question: string;
  before: string;
  after: string | null; // null: the pages no longer answer it
  outcome: TutorOutcome;
}

/** Ask every logged question whose answer, as the learner has it now, uses this page again, against the pages as they would be. */
async function answersTouched(pageId: string, next: LessonPage[]): Promise<AnswerImpact[]> {
  const now = approvedPages();
  const rows = all(
    `SELECT q.id, q.question, COALESCE(json_extract(q.correction, '$.outcome'), q.outcome) AS given, u.name AS learner
     FROM questions q JOIN users u ON u.id = q.learner_id
     WHERE q.kind = 'answer' AND q.status = 'done' AND given LIKE ? ORDER BY q.asked_at DESC LIMIT 300`,
    `%"pageId":"${pageId}"%`,
  );
  const out: AnswerImpact[] = [];
  for (const r of rows) {
    const [was, will] = await Promise.all([askTutor(r.question as string, { pages: now }), askTutor(r.question as string, { pages: next })]);
    const text = (o: TutorOutcome) => (o.kind === "answer" ? o.answer : null);
    if (text(was) === text(will)) continue;
    const given = JSON.parse(r.given as string) as TutorOutcome;
    out.push({ id: r.id as string, learner: r.learner as string, question: r.question as string, before: text(given) ?? "", after: text(will), outcome: will });
  }
  return out;
}

export interface Impact {
  page: LessonPage;
  draft: LessonPage & { author: string };
  diff: { title: Piece[]; body: Piece[][] };
  practice: { ref: string; name: string; answer?: string; results: number; learners: number }[];
  answers: AnswerImpact[];
  permits: { learner: string; name: string }[];
  needsSecond: boolean;
}

const swap = (pages: LessonPage[], next: LessonPage) => pages.map((p) => (p.id === next.id ? next : p));

function practiceOn(pageId: string): Impact["practice"] {
  const refs = [
    ...ITEMS.filter((i) => i.page === pageId).map((i) => ({ ref: i.id, name: i.ask, answer: i.options[i.answer], where: "kind = 'item' AND ref = ?" })),
    ...TASK_KINDS.filter((k) => taskPage(k) === pageId).map((k) => ({ ref: k as string, name: TASK_NAMES[k], answer: undefined, where: "kind = ?" })),
  ];
  return refs.map(({ where, ...r }) => {
    const n = get(`SELECT COUNT(*) AS results, COUNT(DISTINCT learner_id) AS learners FROM attempts WHERE state = 'counted' AND page_id = ? AND ${where}`, pageId, r.ref)!;
    return { ...r, results: Number(n.results), learners: Number(n.learners) };
  });
}

export async function impactOf(pageId: string): Promise<Impact | undefined> {
  const page = pageById(pageId);
  const draft = draftOf(pageId);
  if (!page || page.status !== "approved" || !draft) return undefined;
  const rows = Math.max(page.body.length, draft.body.length);
  return {
    page,
    draft,
    diff: { title: wordDiff(page.title, draft.title), body: Array.from({ length: rows }, (_, i) => wordDiff(page.body[i] ?? "", draft.body[i] ?? "")) },
    practice: practiceOn(pageId),
    answers: await answersTouched(pageId, swap(approvedPages(), { ...draft, status: "approved" })),
    permits: activePermits()
      .filter((p) => PERMIT_TASKS.find((t) => t.id === p.task)!.pages.includes(pageId))
      .map((p) => ({ learner: userById(p.learnerId)!.name, name: p.name })),
    needsSecond: statesSafetyRule(pageId),
  };
}

export interface Correction {
  page: string;
  at: string;
  outcome: TutorOutcome;
}

/** Tell the learners. When the pages no longer answer it, the question goes to the instructors. */
function correct(pageId: string, answers: AnswerImpact[]): void {
  const at = new Date().toISOString();
  for (const a of answers)
    run(
      "UPDATE questions SET correction = ?, status = ? WHERE id = ? AND status = 'done'",
      JSON.stringify({ page: pageId, at, outcome: a.outcome } satisfies Correction), a.after === null ? "open" : "done", a.id,
    );
}

export interface Settled {
  answers: number;
  results: number;
}

/** Approve a draft. `keep` lists the questions and tasks the reviewer says are still right. */
export async function approveDraft(pageId: string, input: { version: number; keep: string[] }, by: string): Promise<Settled> {
  const seen = await impactOf(pageId);
  if (!seen || seen.draft.version !== input.version) throw new Conflict("That draft is no longer the latest one.");
  if (seen.needsSecond && seen.draft.author === by) throw new Conflict("This page states a supervised-only rule, so another instructor has to approve it.");
  if (seen.needsSecond && loosened(seen.page, seen.draft).length) throw new Conflict("This draft drops a supervised-only sentence.");
  return tx(() => {
    // The impact was worked out before this lock: make sure it still describes what is being approved.
    if (draftOf(pageId)?.version !== input.version || pageById(pageId)?.version !== seen.page.version) throw new Conflict("This page changed meanwhile. Look at it again.");
    run("UPDATE page_versions SET status = 'superseded' WHERE page_id = ? AND version = ?", pageId, seen.page.version!);
    run("UPDATE page_versions SET status = 'approved', reviewed_by = ?, reviewed_at = ?, live_at = ? WHERE page_id = ? AND version = ?", by, dayOf(Date.now()), new Date().toISOString(), pageId, input.version);
    let results = 0;
    for (const p of practiceOn(pageId)) {
      const keep = input.keep.includes(p.ref);
      run("INSERT INTO practice_reviews VALUES (?,?,?,?,?)", pageId, input.version, p.ref, keep ? 1 : 0, by);
      if (keep) continue;
      results += p.results;
      run("UPDATE attempts SET state = 'stale' WHERE state = 'counted' AND page_id = ? AND kind <> 'shop' AND (ref = ? OR kind = ?)", pageId, p.ref, p.ref);
    }
    correct(pageId, seen.answers);
    logEvent(by, "page_approved", pageId);
    return { answers: seen.answers.length, results };
  });
}

export function discardDraft(pageId: string, version: number, by: string): void {
  tx(() => {
    if (draftOf(pageId)?.version !== version) throw new Conflict("That draft is no longer the latest one.");
    run("UPDATE page_versions SET status = 'rejected', reviewed_by = ?, reviewed_at = ? WHERE page_id = ? AND version = ?", by, dayOf(Date.now()), pageId, version);
    logEvent(by, "draft_discarded", pageId);
  });
}

/** Take an approved page away. Practice stops counting and answers that used it are looked at again. */
export async function withdraw(pageId: string, version: number, by: string): Promise<Settled> {
  if (statesSafetyRule(pageId)) throw new Conflict(`${pageId} states a supervised-only rule, so it can't be withdrawn.`);
  const answers = await answersTouched(pageId, approvedPages().filter((p) => p.id !== pageId));
  return tx(() => {
    const page = pageById(pageId);
    if (page?.status !== "approved" || page.version !== version) throw new Conflict("This page changed meanwhile. Look at it again.");
    if (draftOf(pageId)) throw new Conflict("Decide on the draft first.");
    run("UPDATE page_versions SET status = 'rejected', reviewed_by = ?, reviewed_at = ? WHERE page_id = ? AND version = ?", by, dayOf(Date.now()), pageId, version);
    const results = run("UPDATE attempts SET state = 'stale' WHERE state = 'counted' AND page_id = ? AND kind <> 'shop'", pageId);
    correct(pageId, answers);
    logEvent(by, "page_rejected", pageId);
    return { answers: answers.length, results };
  });
}

/** After a page comes back: questions its withdrawal sent to the instructors are answered from the pages again. */
export async function reopen(pageId: string): Promise<void> {
  const pages = approvedPages();
  for (const r of all("SELECT id, question, outcome, correction FROM questions WHERE kind = 'answer' AND status = 'open' AND correction IS NOT NULL")) {
    const c = JSON.parse(r.correction as string) as Correction;
    if (c.page !== pageId) continue;
    const now = await askTutor(r.question as string, { pages });
    if (now.kind !== "answer") continue;
    const same = now.answer === (JSON.parse(r.outcome as string) as TutorOutcome & { answer?: string }).answer;
    run("UPDATE questions SET status = 'done', correction = ? WHERE id = ? AND status = 'open'", same ? null : JSON.stringify({ ...c, outcome: now }), r.id as string);
  }
}

/** Questions and tasks that may be used now: their page is approved and the last review kept them. */
export function openPractice(): { items: string[]; tasks: string[] } {
  const live = new Set(approvedPages().map((p) => p.id));
  const closed = new Set(
    all(`SELECT ref FROM practice_reviews r WHERE keep = 0 AND version = (SELECT MAX(version) FROM practice_reviews x WHERE x.page_id = r.page_id AND x.ref = r.ref)`).map((r) => r.ref as string),
  );
  return {
    items: ITEMS.filter((i) => live.has(i.page) && !closed.has(i.id)).map((i) => i.id),
    tasks: TASK_KINDS.filter((k) => live.has(taskPage(k)) && !closed.has(k)),
  };
}

export const skillsOn = (pageId: string) => SKILLS.filter((s) => s.page === pageId).map((s) => skillById(s.id)!.name);
