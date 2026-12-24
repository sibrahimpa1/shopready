/**
 * One SQLite file under DATA_DIR. Every write is a transaction, so two requests
 * can't overwrite each other and a crash can't leave half a change behind.
 * Uses the SQLite built into Node (22.13+): nothing to install or run.
 */
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { MIGRATIONS } from "./migrations";
import { seed } from "./seed";

export type Row = Record<string, unknown>;

export function dataDir(): string {
  // Vercel has a read-only filesystem except /tmp (per instance, wiped on cold start: fine for a demo).
  return process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/shopready" : path.join(process.cwd(), ".data"));
}

let open: { file: string; db: DatabaseSync } | null = null;
let depth = 0;

export function db(): DatabaseSync {
  const file = path.join(/* turbopackIgnore: true */ dataDir(), "shopready.db");
  if (open?.file === file) return open.db;
  open?.db.close();
  open = null;
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  // getBuiltinModule keeps bundlers away from a module they don't know yet.
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const conn = new DatabaseSync(file);
  conn.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  open = { file, db: conn };
  try {
    migrate();
  } catch (e) {
    open = null;
    conn.close();
    throw e;
  }
  return conn;
}

function migrate() {
  tx(() => {
    const at = Number(get("PRAGMA user_version")!.user_version);
    if (at > MIGRATIONS.length) throw new Error(`Database is newer than this build (schema ${at})`);
    for (let v = at; v < MIGRATIONS.length; v++) MIGRATIONS[v](open!.db);
    if (at < MIGRATIONS.length) open!.db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
    if (!get("SELECT 1 AS x FROM users LIMIT 1")) seed();
  });
}

/** Run fn in a write transaction. Nested calls join the outer one. */
export function tx<T>(fn: () => T): T {
  const conn = db();
  if (depth > 0) return fn();
  conn.exec("BEGIN IMMEDIATE");
  depth++;
  try {
    const out = fn();
    conn.exec("COMMIT");
    return out;
  } catch (e) {
    conn.exec("ROLLBACK");
    throw e;
  } finally {
    depth--;
  }
}

// SQLite rows have no prototype, which React refuses to send to the browser: copy them into plain objects.
export const all = (sql: string, ...args: SQLInputValue[]): Row[] => db().prepare(sql).all(...args).map((r) => ({ ...r }));
export const get = (sql: string, ...args: SQLInputValue[]): Row | undefined => {
  const r = db().prepare(sql).get(...args);
  return r && { ...r };
};
export const run = (sql: string, ...args: SQLInputValue[]): number => Number(db().prepare(sql).run(...args).changes);

/** Wipe everything and load the demo data again. */
export function resetDemo(): void {
  tx(() => {
    const tables = all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'sessions'");
    db().exec("PRAGMA defer_foreign_keys = ON");
    for (const t of tables) db().exec(`DELETE FROM "${t.name}"`);
    seed();
  });
}
