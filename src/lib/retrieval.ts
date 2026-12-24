/**
 * Retrieval over instructor-approved pages only: BM25 on paragraphs, a small
 * trade-vocabulary synonym map, and a grounding gate that decides whether the
 * approved material actually covers the question. If it does not, the tutor
 * does not answer: the question goes to an instructor.
 */
import type { LessonPage } from "@/content/lessons";
import { toSentences } from "./paragraphs";

const STOP = new Set(
  (
    "a an the and or but if then so of to in on at by for with from into onto about as is are was were be been being am " +
    "do does did doing have has had i me my we our you your it its this that these those there here what which who whom " +
    "why how when where can could should would will shall may might must just also very really please tell explain " +
    "want know get go put make take use using used not no yes any some all each every thing things okay"
  ).split(" "),
);

const SYNONYM_GROUPS: string[][] = [
  ["ground", "bond", "bonding", "earth"],
  ["wire", "conductor", "cable"],
  ["hot", "line", "supply"],
  ["marrette", "connector", "wirenut"],
  ["light", "lamp", "fixture"],
  ["outlet", "receptacle"],
  ["trap", "ptrap", "jbend"],
  ["screw", "terminal"],
  ["tape", "reidentify", "reidentified"],
  ["leak", "drip"],
  ["allow", "allowed", "permit", "permitted", "ok", "legal"],
];

export function stem(word: string): string {
  let w = word.toLowerCase().replace(/'s$/, "");
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (/(ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  return w;
}

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/p-trap/g, "ptrap")
    .replace(/s-trap/g, "strap")
    .replace(/j-bend/g, "jbend")
    .replace(/wire nut/g, "wirenut")
    .replace(/re-identif/g, "reidentif")
    .replace(/three-way/g, "three way");
}

export function tokenize(text: string): string[] {
  return (normalise(text).match(/[a-z0-9]+/g) ?? []).map(stem);
}

export function queryTerms(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of normalise(text).match(/[a-z0-9]+/g) ?? []) {
    if (STOP.has(raw)) continue;
    const t = stem(raw);
    if (!STOP.has(t)) seen.add(t);
  }
  return [...seen];
}

const SYN = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const stems = group.map(stem);
  for (const s of stems) SYN.set(s, stems);
}
export function variants(term: string): string[] {
  return SYN.get(term) ?? [term];
}

export interface Passage {
  pageId: string;
  lessonId: string;
  title: string;
  page: number;
  index: number; // paragraph index within the page
  text: string;
}

export interface Hit extends Passage {
  score: number;
}

export interface RetrievalResult {
  terms: string[];
  hits: Hit[];
  coverage: number; // share of query terms found on the best page
  grounded: boolean;
  bestPageId?: string;
}

export const MIN_SCORE = 1.5;
export const MIN_COVERAGE = 0.6;

export function passagesOf(pages: LessonPage[]): Passage[] {
  return pages.flatMap((p) =>
    p.body.map((text, index) => ({ pageId: p.id, lessonId: p.lessonId, title: p.title, page: p.page, index, text })),
  );
}

export function retrieve(question: string, pages: LessonPage[], k = 4): RetrievalResult {
  const terms = queryTerms(question);
  const passages = passagesOf(pages);
  if (terms.length === 0 || passages.length === 0) return { terms, hits: [], coverage: 0, grounded: false };

  const docs = passages.map((p) => tokenize(`${p.title} ${p.text}`));
  const avgLen = docs.reduce((n, d) => n + d.length, 0) / docs.length;
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);

  const k1 = 1.2;
  const b = 0.75;
  const N = docs.length;
  const scored: Hit[] = passages.map((p, i) => {
    const d = docs[i];
    const tf = new Map<string, number>();
    for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const term of terms) {
      // a synonym counts, at a small discount
      let best = 0;
      for (const v of variants(term)) {
        const f = tf.get(v) ?? 0;
        if (!f) continue;
        const n = df.get(v) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        const s = (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avgLen));
        best = Math.max(best, v === term ? s : s * 0.8);
      }
      score += best;
    }
    return { ...p, score };
  });

  const hits = scored.filter((h) => h.score > 0).sort((a, b2) => b2.score - a.score);
  const top: Hit[] = [];
  const perPage = new Map<string, number>();
  for (const h of hits) {
    const n = perPage.get(h.pageId) ?? 0;
    if (n >= 2) continue;
    perPage.set(h.pageId, n + 1);
    top.push(h);
    if (top.length >= k) break;
  }

  // Coverage is measured on the best page as a whole, so a question whose words
  // are spread over a page's paragraphs still counts as covered.
  const best = top[0];
  let coverage = 0;
  if (best) {
    const pageTokens = new Set(
      passages.filter((p) => p.pageId === best.pageId).flatMap((p) => tokenize(`${p.title} ${p.text}`)),
    );
    // IDF-weighted: missing a rare, specific word ("three", "gauge", "12") costs
    // far more than missing a common one ("wire", "switch").
    const idf = (t: string) => {
      const n = Math.max(...variants(t).map((v) => df.get(v) ?? 0));
      return Math.log(1 + (N - n + 0.5) / (n + 0.5));
    };
    let total = 0;
    let covered = 0;
    for (const t of terms) {
      const w = idf(t);
      total += w;
      if (variants(t).some((v) => pageTokens.has(v))) covered += w;
    }
    coverage = total ? covered / total : 0;
  }
  const grounded = !!best && best.score >= MIN_SCORE && coverage >= MIN_COVERAGE;
  return { terms, hits: top, coverage, grounded, bestPageId: best?.pageId };
}

/** Pick the sentences that best match the question, keeping their page citation. */
export function extractiveAnswer(question: string, hits: Hit[], maxSentences = 3): { text: string; pageId: string }[] {
  const terms = queryTerms(question);
  const sentences = hits.flatMap((h, rank) =>
    toSentences(h.text).map((s, pos) => {
      const toks = new Set(tokenize(s));
      const overlap = terms.filter((t) => variants(t).some((v) => toks.has(v))).length;
      return { text: s, pageId: h.pageId, score: overlap + (hits.length - rank) * 0.1 - pos * 0.01, rank, pos };
    }),
  );
  return sentences
    .filter((s) => s.score >= 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.rank - b.rank || a.pos - b.pos)
    .map(({ text, pageId }) => ({ text, pageId }));
}
