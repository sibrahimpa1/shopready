/** Demo data. Dates are relative to the first run so the cohort always looks current. */
import { roster } from "@/content/roster";
import { seedPages } from "@/content/lessons";
import { run } from "./db";
import { seedPractice } from "./seed-practice";

const DAY = 86_400_000;

export function seed(now = Date.now()): void {
  const ago = (days: number) => new Date(now - days * DAY).toISOString();
  for (const u of roster) run("INSERT INTO users VALUES (?,?,?)", u.id, u.name, u.role);
  for (const p of seedPages) {
    run("INSERT INTO pages VALUES (?,?,?)", p.id, p.lessonId, p.page);
    run(
      "INSERT INTO page_versions VALUES (?,1,?,?,?,?,?,?,?,?,?)",
      p.id, p.title, JSON.stringify(p.body), p.status, p.source ?? null, "J. Alvarez",
      ago(40), p.reviewedBy ?? null, p.reviewedAt ?? null, p.status === "approved" ? ago(40) : null,
    );
  }
  const waiting: [string, string, string, string[], number][] = [
    ["seed-1", "grace", "Can I use 12 gauge wire instead of 14 on the practice board?", ["E2-1"], 1.3],
    ["seed-2", "chloe", "How long can the trap arm be for a 1-1/2 inch drain?", ["P1-3"], 1.1],
  ];
  for (const [id, learner, q, near, days] of waiting)
    run(
      "INSERT INTO questions (id, client_id, learner_id, question, asked_at, kind, outcome, near, status) VALUES (?,?,?,?,?,'escalate',?,?,'open')",
      id, id, learner, q, ago(days), JSON.stringify({ kind: "escalate", reason: "no_approved_source", nearMiss: [], coverage: 0 }), JSON.stringify(near),
    );
  seedPractice(now);
}
