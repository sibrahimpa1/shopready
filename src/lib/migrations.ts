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
];
