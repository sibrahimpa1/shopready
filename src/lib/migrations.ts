import type { DatabaseSync } from "node:sqlite";

/** Applied in order, once each. Never edit a published step: add a new one. */
export const MIGRATIONS: ((db: DatabaseSync) => void)[] = [
  (db) =>
    db.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('learner','instructor'))
      );
      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL
      );
      CREATE TABLE pages (id TEXT PRIMARY KEY, lesson_id TEXT NOT NULL, page INTEGER NOT NULL, UNIQUE (lesson_id, page));
      CREATE TABLE page_versions (
        page_id TEXT NOT NULL REFERENCES pages(id), version INTEGER NOT NULL,
        title TEXT NOT NULL, body TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('approved','pending','rejected','superseded')),
        source TEXT, author TEXT, created_at TEXT NOT NULL, reviewed_by TEXT, reviewed_at TEXT,
        PRIMARY KEY (page_id, version)
      );
      CREATE UNIQUE INDEX one_approved ON page_versions(page_id) WHERE status = 'approved';
      CREATE UNIQUE INDEX one_pending ON page_versions(page_id) WHERE status = 'pending';
      CREATE TABLE questions (
        id TEXT PRIMARY KEY, client_id TEXT NOT NULL, learner_id TEXT NOT NULL REFERENCES users(id),
        question TEXT NOT NULL, asked_at TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('answer','escalate','supervised','photo')),
        outcome TEXT NOT NULL, near TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL CHECK (status IN ('done','open','answered')),
        answer TEXT, answered_by TEXT, answered_at TEXT,
        UNIQUE (learner_id, client_id)
      );
      CREATE INDEX questions_open ON questions(status, asked_at);
      CREATE TABLE photos (
        question_id TEXT PRIMARY KEY REFERENCES questions(id), type TEXT NOT NULL, bytes BLOB NOT NULL
      );
      CREATE TABLE events (id INTEGER PRIMARY KEY, at TEXT NOT NULL, actor TEXT NOT NULL, type TEXT NOT NULL, detail TEXT);
    `),
  (db) =>
    db.exec(`
      CREATE TABLE attempts (
        id TEXT PRIMARY KEY, learner_id TEXT NOT NULL REFERENCES users(id),
        skill TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, work TEXT NOT NULL,
        page_id TEXT, page_version INTEGER,
        at TEXT NOT NULL, received_at TEXT NOT NULL,
        correct INTEGER NOT NULL, assisted INTEGER NOT NULL, detail TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('counted','stale','void')), by_name TEXT
      );
      CREATE INDEX attempts_learner ON attempts(learner_id, at);
      CREATE INDEX attempts_page ON attempts(page_id, state);
    `),
  (db) =>
    db.exec(`
      CREATE TABLE permits (
        id TEXT PRIMARY KEY, learner_id TEXT NOT NULL REFERENCES users(id), task TEXT NOT NULL,
        issued_by TEXT NOT NULL, issued_at TEXT NOT NULL, expires_at TEXT NOT NULL,
        checklist TEXT NOT NULL, evidence TEXT NOT NULL,
        revoked_at TEXT, revoked_by TEXT
      );
      CREATE INDEX permits_learner ON permits(learner_id, issued_at);
      CREATE TABLE shop_sessions (
        id TEXT PRIMARY KEY, held_on TEXT NOT NULL, setup TEXT NOT NULL, plan TEXT NOT NULL,
        published_by TEXT NOT NULL, published_at TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('published','replaced','cancelled'))
      );
      CREATE UNIQUE INDEX one_session_a_day ON shop_sessions(held_on) WHERE state = 'published';
      /* What the reviewer said about each question and task when a page changed. */
      CREATE TABLE practice_reviews (
        page_id TEXT NOT NULL, version INTEGER NOT NULL, ref TEXT NOT NULL, keep INTEGER NOT NULL, by_name TEXT NOT NULL,
        PRIMARY KEY (page_id, version, ref)
      );
      ALTER TABLE questions ADD COLUMN correction TEXT;
    `),
  (db) =>
    db.exec(`
      /* When a version went live. A withdrawn page and a discarded draft are both 'rejected'; only the first was ever read. */
      ALTER TABLE page_versions ADD COLUMN live_at TEXT;
      UPDATE page_versions SET live_at = COALESCE(reviewed_at, created_at)
        WHERE status = 'approved' OR (status = 'superseded' AND reviewed_by IS NOT NULL)
        OR (status = 'rejected' AND NOT EXISTS (
          SELECT 1 FROM events e WHERE e.type = 'draft_discarded' AND e.detail = page_id AND e.actor = reviewed_by AND substr(e.at, 1, 10) = reviewed_at));
      /* Ties a session to the code it was opened with, so changing the code ends it. */
      ALTER TABLE sessions ADD COLUMN code_hash TEXT NOT NULL DEFAULT '';
    `),
];
