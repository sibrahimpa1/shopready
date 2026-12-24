/**
 * The part of node:sqlite that src/lib/db.ts uses, on SQLite compiled to WebAssembly.
 * Everything above it (tables, queries, transactions, seeding) is the app's own code.
 * The unit tests run against this as well as against Node's SQLite.
 */
import init, { type Database, type Engine, type Value } from "sql.js";

let engine: Engine;
let image: Uint8Array | undefined; // what the next database opens with
let current: DatabaseSync | undefined;

export async function loadEngine(locateFile?: (file: string) => string): Promise<void> {
  engine ??= await init(locateFile && { locateFile });
}

export class DatabaseSync {
  #db: Database;
  #saved = 0;

  constructor(_file: string) {
    this.#db = new engine.Database(image);
    image = undefined;
    current = this;
    this.#connected();
  }

  /** On by default in Node; a new connection here starts with it off. */
  #connected() {
    this.#db.exec("PRAGMA foreign_keys = ON");
  }

  exec(sql: string): void {
    this.#db.exec(sql);
  }

  prepare(sql: string) {
    const use = <T>(args: Value[], fn: (s: ReturnType<Database["prepare"]>) => T): T => {
      // Node refuses these, so the stand-in does too.
      for (const a of args) if (a === undefined || typeof a === "boolean") throw new TypeError(`Provided value cannot be bound to SQLite parameter: ${a}`);
      const s = this.#db.prepare(sql);
      try {
        s.bind(args);
        return fn(s);
      } finally {
        s.free();
      }
    };
    return {
      all: (...args: Value[]) =>
        use(args, (s) => {
          const rows = [];
          while (s.step()) rows.push(s.getAsObject());
          return rows;
        }),
      get: (...args: Value[]) => use(args, (s) => (s.step() ? s.getAsObject() : undefined)),
      run: (...args: Value[]) => use(args, (s) => (s.step(), { changes: this.#db.getRowsModified() })),
    };
  }

  close(): void {
    this.#db.close();
    if (current === this) current = undefined;
  }

  #writes = () => Number(this.prepare("SELECT total_changes() AS n").get()!.n);

  get changed(): boolean {
    return this.#writes() !== this.#saved;
  }

  /** The whole database as bytes. sql.js reconnects to do this, so the connection settings go on again. */
  bytes(): Uint8Array {
    const out = this.#db.export();
    this.#connected();
    this.#saved = this.#writes();
    return out;
  }

  load(bytes: Uint8Array): void {
    this.#db.close();
    this.#db = new engine.Database(bytes);
    this.#connected();
    this.#saved = 0;
  }
}

/** Continue from saved bytes: now if a database is open, otherwise when it opens. */
export function restore(bytes: Uint8Array): void {
  if (current) current.load(bytes);
  else image = bytes;
}

/** The bytes to save, or null when nothing was written since last time. */
export const unsaved = (): Uint8Array | null => (current?.changed ? current.bytes() : null);
