/**
 * Keeps the database in this browser. Each request takes a lock, picks up what another
 * tab saved, runs, and saves what it wrote, so a learner and an instructor can be open side by side.
 */
import { restore, unsaved } from "./engine";

interface Saved {
  data: string; // which demo data it grew from
  version: number;
  bytes: Uint8Array;
}

const NAME = "shopready-demo";
let version = 0;
let idb: Promise<IDBDatabase | null> | undefined;
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(NAME);

/** Null when the browser keeps nothing (some private windows): the demo then lasts as long as the tab. */
const open = () =>
  (idb ??= new Promise((done) => {
    try {
      const req = indexedDB.open(NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("app");
      req.onsuccess = () => done(req.result);
      req.onerror = () => done(null);
    } catch {
      done(null);
    }
  }));

async function read<T>(key: string): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((done) => {
    const req = db.transaction("app").objectStore("app").get(key);
    req.onsuccess = () => done(req.result);
    req.onerror = () => done(undefined);
  });
}

async function write(saved: Saved): Promise<void> {
  const db = await open();
  if (!db) return;
  await new Promise<void>((done) => {
    const t = db.transaction("app", "readwrite");
    t.objectStore("app").put({ data: saved.data, version: saved.version }, "stamp");
    t.objectStore("app").put(saved.bytes, "bytes");
    t.oncomplete = () => done();
    t.onerror = t.onabort = () => (console.warn("This browser's storage is full: changes last until the tab closes."), done());
  });
}

async function catchUp(): Promise<void> {
  const stamp = await read<Omit<Saved, "bytes">>("stamp");
  if (!stamp || stamp.version === version) return;
  if (stamp.data !== __DEMO_DATA__) {
    // Saved by another version of the demo. A page that just opened starts over; one left open gets the new version.
    if (version > 0) location.reload();
    else version = stamp.version;
    return;
  }
  const bytes = await read<Uint8Array>("bytes");
  if (bytes) restore(bytes);
  version = stamp.version;
}

export async function withStore<T>(fn: () => T | Promise<T>): Promise<T> {
  const job = async () => {
    await catchUp();
    try {
      return await fn();
    } finally {
      const bytes = unsaved();
      if (bytes) {
        await write({ data: __DEMO_DATA__, version: ++version, bytes });
        tabs?.postMessage("changed");
      }
    }
  };
  return navigator.locks ? navigator.locks.request(NAME, job) : job();
}

export const onOtherTab = (fn: () => void) => tabs?.addEventListener("message", fn);
