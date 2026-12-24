/** Word-by-word difference between two texts, for reviewing a changed page. */
export interface Piece {
  text: string;
  kind: "same" | "added" | "removed";
}

export function wordDiff(before: string, after: string): Piece[] {
  const a = before.split(/(?<=\s)/);
  const b = after.split(/(?<=\s)/);
  const same = (i: number, j: number) => a[i].trim() === b[j].trim();
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) len[i][j] = same(i, j) ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const out: Piece[] = [];
  const add = (kind: Piece["kind"], text: string) => {
    const last = out[out.length - 1];
    if (last?.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && same(i, j)) (add("same", b[j]), i++, j++);
    else if (i < a.length && (j === b.length || len[i + 1][j] >= len[i][j + 1])) add("removed", a[i++]);
    else add("added", b[j++]);
  }
  return out.filter((p) => p.text);
}
