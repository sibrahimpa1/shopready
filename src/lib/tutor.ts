/**
 * The tutor pipeline, in the order that makes it safe:
 *   1. safety rules in code (supervised-only topics never reach retrieval or a model)
 *   2. retrieval over approved pages + grounding gate (no approved source → instructor)
 *   3. answer: Claude from the retrieved passages, or extractive without a key
 *   4. checks on the model's answer: every cited page must be one we retrieved, and
 *      the answer itself must not touch a supervised-only topic
 */
import type { LessonPage } from "@/content/lessons";
import { checkSafety } from "./safety";
import { retrieve, extractiveAnswer, type Hit } from "./retrieval";
import type { TutorAnswer } from "./ai";

export type TutorOutcome =
  | {
      kind: "answer";
      answer: string;
      citations: Citation[];
      mode: "ai" | "extractive";
      coverage: number;
    }
  | { kind: "escalate"; reason: "no_approved_source"; nearMiss: Citation[]; coverage: number }
  | { kind: "supervised"; ruleId: string; label: string; guidance: string; citation?: Citation };

export interface Citation {
  pageId: string;
  title: string;
  excerpt: string;
}

export interface TutorDeps {
  pages: LessonPage[]; // approved pages only
  ai?: (q: string, passages: { pageId: string; title: string; text: string }[]) => Promise<TutorAnswer | null>;
}

function cite(pages: LessonPage[], pageId: string, excerpt?: string): Citation | undefined {
  const p = pages.find((x) => x.id === pageId);
  if (!p) return undefined;
  return { pageId, title: p.title, excerpt: excerpt ?? p.body[0] };
}

export async function askTutor(question: string, deps: TutorDeps): Promise<TutorOutcome> {
  const q = question.trim().slice(0, 500);

  // 1. Safety gate: a rule in code, not the model's call.
  const gate = checkSafety(q);
  if (gate) {
    return {
      kind: "supervised",
      ruleId: gate.rule.id,
      label: gate.rule.label,
      guidance: gate.rule.guidance,
      citation: cite(deps.pages, gate.rule.cite),
    };
  }

  // 2. Retrieval + grounding gate.
  const r = retrieve(q, deps.pages);
  if (!r.grounded) {
    const nearMiss = dedupe(r.hits).slice(0, 2).map((h) => toCitation(h));
    return { kind: "escalate", reason: "no_approved_source", nearMiss, coverage: r.coverage };
  }

  // 3a. Model answer, constrained to retrieved passages.
  if (deps.ai) {
    try {
      const out = await deps.ai(q, r.hits.map((h) => ({ pageId: h.pageId, title: h.title, text: h.text })));
      if (out && !out.supported) {
        return { kind: "escalate", reason: "no_approved_source", nearMiss: dedupe(r.hits).slice(0, 2).map(toCitation), coverage: r.coverage };
      }
      // 4. Citation check: drop anything the model cites that we did not retrieve.
      const allowed = new Set(r.hits.map((h) => h.pageId));
      const cited = out ? [...new Set(out.citations)].filter((id) => allowed.has(id)) : [];
      // A model answer that wanders into a supervised-only topic is dropped for the quoted pages.
      if (out && out.answer.trim() && cited.length > 0 && !checkSafety(out.answer)) {
        return {
          kind: "answer",
          answer: out.answer.trim(),
          citations: cited.map((id) => toCitation(r.hits.find((h) => h.pageId === id)!)),
          mode: "ai",
          coverage: r.coverage,
        };
      }
      // Unsupported citations or empty answer: fall through to the extractive answer.
    } catch {
      // API down, rate-limited or no credit: the extractive path still works.
    }
  }

  // 3b. Extractive answer: sentences copied from the approved pages, each cited.
  const sentences = extractiveAnswer(q, r.hits);
  if (sentences.length === 0) {
    return { kind: "escalate", reason: "no_approved_source", nearMiss: dedupe(r.hits).slice(0, 2).map(toCitation), coverage: r.coverage };
  }
  const pageIds = [...new Set(sentences.map((s) => s.pageId))];
  return {
    kind: "answer",
    answer: sentences.map((s) => s.text).join(" "),
    citations: pageIds.map((id) => toCitation(r.hits.find((h) => h.pageId === id)!)),
    mode: "extractive",
    coverage: r.coverage,
  };
}

function toCitation(h: Hit): Citation {
  return { pageId: h.pageId, title: h.title, excerpt: h.text };
}

function dedupe(hits: Hit[]): Hit[] {
  const seen = new Set<string>();
  return hits.filter((h) => (seen.has(h.pageId) ? false : (seen.add(h.pageId), true)));
}
