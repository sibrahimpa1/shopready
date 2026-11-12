/**
 * Tiny JSON-file store for the demo: page review status, instructor escalations
 * and usage events. One file under DATA_DIR (default ./.data). Swap for Postgres
 * in production; the shape stays the same.
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { seedPages, type LessonPage, type PageStatus } from "@/content/lessons";

export type EscalationReason = "no_approved_source" | "safety" | "photo_review";

export interface Escalation {
  id: string;
  question: string;
  learner: string;
  reason: EscalationReason;
  nearMiss: string[]; // closest page ids, to help the instructor answer
  createdAt: string;
  status: "open" | "answered";
  answer?: string;
  answeredBy?: string;
  answeredAt?: string;
}

export type EventType = "ask" | "answered" | "escalated" | "safety_gate" | "activity";

export interface UsageEvent {
  type: EventType;
  at: string;
  detail?: string;
}

interface State {
  version: 1;
  pages: LessonPage[];
  escalations: Escalation[];
  events: UsageEvent[];
}

function dataFile(): string {
  // Vercel has a read-only filesystem except /tmp (per instance, wiped on cold start: fine for a demo).
  const dir = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/shopready" : path.join(process.cwd(), ".data"));
  return path.join(dir, "shopready.json");
}

function fresh(): State {
  return { version: 1, pages: structuredClone(seedPages), escalations: seedEscalations(), events: [] };
}

function seedEscalations(): Escalation[] {
  // Two realistic open questions so the instructor queue is not empty on first run.
  return [
    {
      id: "esc-seed-1",
      question: "Can I use 12 gauge wire instead of 14 on the practice board?",
      learner: "Learner 07",
      reason: "no_approved_source",
      nearMiss: ["E2-1"],
      createdAt: "2026-11-11T14:12:00.000Z",
      status: "open",
    },
    {
      id: "esc-seed-2",
      question: "How long can the trap arm be for a 1-1/2 inch drain?",
      learner: "Learner 03",
      reason: "no_approved_source",
      nearMiss: ["P1-3"],
      createdAt: "2026-11-11T15:40:00.000Z",
      status: "open",
    },
  ];
}

function load(): State {
  const file = dataFile();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as State;
    if (parsed.version === 1) return parsed;
  } catch {
    /* first run or unreadable: start fresh */
  }
  const state = fresh();
  save(state);
  return state;
}

function save(state: State): void {
  const file = dataFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, file);
}

function mutate<T>(fn: (s: State) => T): T {
  const state = load();
  const out = fn(state);
  save(state);
  return out;
}

// ---------- pages ----------
export function allPages(): LessonPage[] {
  return load().pages;
}

export function approvedPages(): LessonPage[] {
  return load().pages.filter((p) => p.status === "approved");
}

export function pageById(id: string): LessonPage | undefined {
  return load().pages.find((p) => p.id === id);
}

export function setPageStatus(id: string, status: PageStatus, reviewer: string): LessonPage | undefined {
  return mutate((s) => {
    const page = s.pages.find((p) => p.id === id);
    if (!page) return undefined;
    page.status = status;
    page.reviewedBy = reviewer;
    page.reviewedAt = new Date().toISOString().slice(0, 10);
    return page;
  });
}

export function addPendingPages(lessonId: string, title: string, paragraphs: string[], source: string): LessonPage {
  return mutate((s) => {
    const inLesson = s.pages.filter((p) => p.lessonId === lessonId);
    const page: LessonPage = {
      id: `${lessonId}-${inLesson.length + 1}`,
      lessonId,
      page: inLesson.length + 1,
      title,
      body: paragraphs,
      status: "pending",
      source,
    };
    s.pages.push(page);
    return page;
  });
}

// ---------- escalations ----------
export function listEscalations(): Escalation[] {
  return [...load().escalations].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createEscalation(e: Omit<Escalation, "id" | "createdAt" | "status">): Escalation {
  return mutate((s) => {
    const esc: Escalation = { ...e, id: randomUUID(), createdAt: new Date().toISOString(), status: "open" };
    s.escalations.push(esc);
    return esc;
  });
}

export function answerEscalation(id: string, answer: string, by: string): Escalation | undefined {
  return mutate((s) => {
    const esc = s.escalations.find((x) => x.id === id);
    if (!esc) return undefined;
    esc.status = "answered";
    esc.answer = answer;
    esc.answeredBy = by;
    esc.answeredAt = new Date().toISOString();
    return esc;
  });
}

// ---------- events ----------
export function logEvent(type: EventType, detail?: string): void {
  mutate((s) => {
    s.events.push({ type, at: new Date().toISOString(), detail });
    if (s.events.length > 5000) s.events.splice(0, s.events.length - 5000);
  });
}

export function listEvents(): UsageEvent[] {
  return load().events;
}

export function resetStore(): void {
  save(fresh());
}
