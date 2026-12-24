/** Queries and writes for pages, questions and the activity log. */
import { randomUUID } from "node:crypto";
import type { LessonPage, PageStatus } from "@/content/lessons";
import type { User } from "@/content/roster";
import { dayOf } from "./dates";
import { SAFETY_RULES } from "./safety";
import type { TutorOutcome } from "./tutor";
import { all, get, resetDemo, run, tx, type Row } from "./db";

export class Conflict extends Error {}

// ---------- users ----------
export const users = (): User[] => all("SELECT * FROM users ORDER BY role, name") as unknown as User[];
export const userById = (id: string) => get("SELECT * FROM users WHERE id = ?", id) as unknown as User | undefined;

// ---------- pages ----------
const toPage = (r: Row): LessonPage => ({
  id: r.id as string,
  lessonId: r.lesson_id as string,
  page: Number(r.page),
  version: Number(r.version),
  title: r.title as string,
  body: JSON.parse(r.body as string),
  status: r.status as PageStatus,
  source: (r.source as string) ?? undefined,
  reviewedBy: (r.reviewed_by as string) ?? undefined,
  reviewedAt: (r.reviewed_at as string) ?? undefined,
});

/** One entry per page: the approved version if there is one, else the last one that was, else the newest. */
export function allPages(): LessonPage[] {
  return all(`
    SELECT p.id, p.lesson_id, p.page, v.* FROM pages p JOIN page_versions v ON v.page_id = p.id
    WHERE v.version = (
      SELECT version FROM page_versions x WHERE x.page_id = p.id ORDER BY x.status = 'approved' DESC, x.live_at IS NOT NULL DESC, x.version DESC LIMIT 1
    ) ORDER BY p.lesson_id, p.page`).map(toPage);
}

export function approvedPages(): LessonPage[] {
  return all(`
    SELECT p.id, p.lesson_id, p.page, v.* FROM pages p JOIN page_versions v ON v.page_id = p.id
    WHERE v.status = 'approved' ORDER BY p.lesson_id, p.page`).map(toPage);
}

export function pageVersion(id: string, version: number): LessonPage | undefined {
  const r = get("SELECT p.id, p.lesson_id, p.page, v.* FROM pages p JOIN page_versions v ON v.page_id = p.id WHERE p.id = ? AND v.version = ?", id, version);
  return r && toPage(r);
}
/** Pages with a revision waiting next to the approved version. */
export const draftedPages = () =>
  all("SELECT page_id FROM page_versions v WHERE status = 'pending' AND EXISTS (SELECT 1 FROM page_versions x WHERE x.page_id = v.page_id AND x.status = 'approved')").map((r) => r.page_id as string);

export const pageById = (id: string) => allPages().find((p) => p.id === id);

/** Approve, withdraw or put back a page. A page that a supervised-only rule cites can't be withdrawn. */
export function setPageStatus(id: string, status: Exclude<PageStatus, "superseded">, reviewer: string): LessonPage | undefined {
  return tx(() => {
    const page = pageById(id);
    if (!page) return undefined;
    if (page.status === status) return page; // nothing to decide, and the first reviewer stays on record
    if (page.status === "approved" && SAFETY_RULES.some((r) => r.cite === id))
      throw new Conflict(`${id} states a supervised-only rule, so it can't be withdrawn.`);
    if (page.status === "approved" && status === "pending" && draftedPages().includes(id)) throw new Conflict("This page already has a draft waiting.");
    run("UPDATE page_versions SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE page_id = ? AND version = ?", status, reviewer, dayOf(Date.now()), id, page.version!);
    if (status === "approved") {
      run("UPDATE page_versions SET live_at = ? WHERE page_id = ? AND version = ?", new Date().toISOString(), id, page.version!);
      // Back as it was: practice counts again wherever it would if it came in now.
      for (const a of all("SELECT id, kind, ref, page_version FROM attempts WHERE state = 'stale' AND page_id = ?", id))
        if (stillGood(id, a.kind === "item" ? (a.ref as string) : (a.kind as string), Number(a.page_version), page.version!)) run("UPDATE attempts SET state = 'counted' WHERE id = ?", a.id as string);
    }
    logEvent(reviewer, `page_${status}`, id);
    return pageById(id);
  });
}

/** Work done on an older version counts when every review since said its question or task is still right. */
export function stillGood(page: string, ref: string, done: number, live: number): boolean {
  if (done > live) return false;
  const reviews = all("SELECT version, keep FROM practice_reviews WHERE page_id = ? AND ref = ?", page, ref);
  if (reviews.length && reviews.reduce((a, b) => (Number(b.version) > Number(a.version) ? b : a)).keep !== 1) return false;
  return done === live || (reviews.some((r) => r.version === live) && reviews.every((r) => Number(r.version) <= done || r.keep === 1));
}

export function addPendingPages(lessonId: string, title: string, paragraphs: string[], source: string, author = "Instructor"): LessonPage {
  return tx(() => {
    const n = Number(get("SELECT COALESCE(MAX(page), 0) + 1 AS n FROM pages WHERE lesson_id = ?", lessonId)!.n);
    const id = `${lessonId}-${n}`;
    run("INSERT INTO pages VALUES (?,?,?)", id, lessonId, n);
    run(
      "INSERT INTO page_versions (page_id, version, title, body, status, source, author, created_at) VALUES (?,1,?,?,'pending',?,?,?)",
      id, title, JSON.stringify(paragraphs), source, author, new Date().toISOString(),
    );
    logEvent(author, "page_added", id);
    return pageById(id)!;
  });
}

// ---------- questions ----------
export type QuestionKind = "answer" | "escalate" | "supervised" | "photo";

export interface Question {
  id: string;
  learnerId: string;
  learner: string;
  question: string;
  askedAt: string;
  kind: QuestionKind;
  outcome: TutorOutcome | { kind: "photo"; why: string };
  near: string[]; // closest page ids, to help the instructor answer
  status: "done" | "open" | "answered";
  answer?: string;
  answeredBy?: string;
  answeredAt?: string;
  correction?: { page: string; at: string; outcome: TutorOutcome }; // the page behind it changed since
}

const Q = "SELECT q.*, u.name AS learner FROM questions q JOIN users u ON u.id = q.learner_id";
const toQuestion = (r: Row): Question => ({
  id: r.id as string,
  learnerId: r.learner_id as string,
  learner: r.learner as string,
  question: r.question as string,
  askedAt: r.asked_at as string,
  kind: r.kind as QuestionKind,
  outcome: JSON.parse(r.outcome as string),
  near: JSON.parse(r.near as string),
  status: r.status as Question["status"],
  answer: (r.answer as string) ?? undefined,
  answeredBy: (r.answered_by as string) ?? undefined,
  answeredAt: (r.answered_at as string) ?? undefined,
  correction: r.correction ? JSON.parse(r.correction as string) : undefined,
});

export const questionById = (id: string) => {
  const r = get(`${Q} WHERE q.id = ?`, id);
  return r && toQuestion(r);
};
export const questionByClientId = (learnerId: string, clientId: string) => {
  const r = get(`${Q} WHERE q.learner_id = ? AND q.client_id = ?`, learnerId, clientId);
  return r && toQuestion(r);
};
/** Everything one learner asked, oldest first. */
export const questionsOf = (learnerId: string, limit = 60) =>
  all(`${Q} WHERE q.learner_id = ? ORDER BY q.asked_at DESC LIMIT ?`, learnerId, limit).map(toQuestion).reverse();
/** What the instructors have to look at: everything still open, then the latest they answered. Newest first in each. */
export const inbox = () => [
  ...all(`${Q} WHERE q.status = 'open' ORDER BY q.asked_at DESC`).map(toQuestion),
  ...all(`${Q} WHERE q.status = 'answered' ORDER BY q.asked_at DESC LIMIT 200`).map(toQuestion),
];

export interface NewQuestion {
  clientId: string;
  learnerId: string;
  question: string;
  outcome: Question["outcome"];
  near: string[];
  photo?: { type: string; bytes: Uint8Array };
}

/** Sending the same question twice (a retry, a flaky connection) stores it once. */
export function saveQuestion(q: NewQuestion): Question {
  return tx(() => {
    const before = questionByClientId(q.learnerId, q.clientId);
    if (before) {
      if (before.question !== q.question) throw new Conflict("That id was already used for another question.");
      return before;
    }
    const id = randomUUID();
    run(
      "INSERT INTO questions (id, client_id, learner_id, question, asked_at, kind, outcome, near, status) VALUES (?,?,?,?,?,?,?,?,?)",
      id, q.clientId, q.learnerId, q.question, new Date().toISOString(), q.outcome.kind, JSON.stringify(q.outcome),
      JSON.stringify(q.near), q.outcome.kind === "answer" ? "done" : "open",
    );
    if (q.photo) run("INSERT INTO photos VALUES (?,?,?)", id, q.photo.type, q.photo.bytes);
    return questionById(id)!;
  });
}

export function photoOf(questionId: string): { type: string; bytes: Uint8Array; learnerId: string } | undefined {
  const r = get("SELECT f.type, f.bytes, q.learner_id FROM photos f JOIN questions q ON q.id = f.question_id WHERE q.id = ?", questionId);
  return r && { type: r.type as string, bytes: r.bytes as Uint8Array, learnerId: r.learner_id as string };
}

/** First answer wins: a second instructor gets a conflict instead of silently replacing it. */
export function answerQuestion(id: string, answer: string, by: string): Question | undefined {
  return tx(() => {
    const q = questionById(id);
    if (!q) return undefined;
    if (q.status !== "open") throw new Conflict(q.answeredBy ? `${q.answeredBy} already answered this.` : "This one doesn't need an answer.");
    run("UPDATE questions SET status = 'answered', answer = ?, answered_by = ?, answered_at = ? WHERE id = ?", answer, by, new Date().toISOString(), id);
    logEvent(by, "question_answered", id);
    return questionById(id);
  });
}

export function questionCounts() {
  const n = (where: string) => Number(get(`SELECT COUNT(*) AS n FROM questions WHERE ${where}`)!.n);
  return {
    asked: n("1"),
    answer: n("kind = 'answer'"),
    escalate: n("kind = 'escalate'"),
    supervised: n("kind = 'supervised'"),
    photo: n("kind = 'photo'"),
    open: n("status = 'open'"),
    answered: n("status = 'answered'"),
  };
}

// ---------- activity log ----------
export interface LogEvent {
  at: string;
  actor: string;
  type: string;
  detail?: string;
}

export function logEvent(actor: string, type: string, detail?: string): void {
  run("INSERT INTO events (at, actor, type, detail) VALUES (?,?,?,?)", new Date().toISOString(), actor, type, detail ?? null);
  run("DELETE FROM events WHERE id <= (SELECT MAX(id) FROM events) - 5000");
}

export const listEvents = (limit = 5000) => all("SELECT at, actor, type, detail FROM events ORDER BY id DESC LIMIT ?", limit) as unknown as LogEvent[];

export const resetStore = resetDemo;
