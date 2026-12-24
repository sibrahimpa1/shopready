/** Pasted text into paragraphs: a blank line starts a new one. */
export const toParagraphs = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

/** A full stop ends a sentence only when a space follows, so "1.5 m" stays whole. The last one may have none. */
export const toSentences = (text: string): string[] =>
  text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
