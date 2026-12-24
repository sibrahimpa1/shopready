/**
 * Sign-in. A session is a random token; the database keeps only its hash.
 * Without SHOPREADY_CODES this is a demo: anyone can pick a name. With it,
 * every person needs their own code and nothing is open.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { DEFAULT_INSTRUCTOR, DEFAULT_LEARNER, type Role, type User } from "@/content/roster";
import { get, run, tx } from "./db";
import { allow } from "./limits";
import { userById } from "./store";

export const COOKIE = "shopready_session";
export const SESSION_HOURS = 12;

const sha = (s: string) => createHash("sha256").update(s).digest();

export function codes(): Map<string, string> | null {
  const raw = process.env.SHOPREADY_CODES?.trim();
  if (!raw) return null;
  const out = new Map<string, string>();
  for (const pair of raw.split(",")) {
    const i = pair.indexOf(":");
    const id = pair.slice(0, i).trim();
    const code = pair.slice(i + 1).trim();
    if (i < 1 || code.length < 8) throw new Error("SHOPREADY_CODES needs user-id:code pairs with codes of 8 characters or more");
    out.set(id, code);
  }
  return out;
}

export const demoSignIn = () => codes() === null;

/** What a session is tied to: nothing in the demo, the person's own code otherwise. Hashed with the token, so it gives neither away. */
function codeHash(token: string, userId: string): string | null {
  const table = codes();
  if (!table) return "";
  const code = table.get(userId);
  return code === undefined ? null : sha(`${token}:${code}`).toString("hex");
}

export function startSession(userId: string, now = Date.now()): { token: string; expires: Date } {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(now + SESSION_HOURS * 3_600_000);
  tx(() => {
    run("DELETE FROM sessions WHERE expires_at < ?", new Date(now).toISOString());
    run("INSERT INTO sessions VALUES (?,?,?,?,?)", sha(token).toString("hex"), userId, new Date(now).toISOString(), expires.toISOString(), codeHash(token, userId) ?? "");
  });
  return { token, expires };
}

export function endSession(token: string): void {
  run("DELETE FROM sessions WHERE token_hash = ?", sha(token).toString("hex"));
}

export function userFromToken(token: string | undefined, now = Date.now()): User | null {
  if (!token || token.length > 100) return null;
  const s = get("SELECT user_id, expires_at, code_hash FROM sessions WHERE token_hash = ?", sha(token).toString("hex"));
  if (!s || (s.expires_at as string) <= new Date(now).toISOString()) return null;
  if (s.code_hash !== codeHash(token, s.user_id as string)) return null; // codes were set up, or this one changed
  return userById(s.user_id as string) ?? null;
}

export function readCookie(header: string | null, name = COOKIE): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

export type SignIn = { ok: true; user: User } | { ok: false; status: 401 | 429; error: string };

export function signIn(userId: string, code: string | undefined): SignIn {
  const table = codes();
  const user = userById(userId);
  if (!table) return user ? { ok: true, user } : { ok: false, status: 401, error: "Pick a name from the list." };
  if (!allow(`signin:${userId}`, 8, 15 * 60_000)) return { ok: false, status: 429, error: "Too many tries. Wait 15 minutes." };
  // Compare against something even when the name is unknown, so both cases take the same path.
  const same = timingSafeEqual(sha(code ?? ""), sha(table.get(userId) ?? randomBytes(16).toString("hex")));
  if (!same || !user) return { ok: false, status: 401, error: "That name and code don't match." };
  return { ok: true, user };
}

/** In the demo, opening a page straight from a link signs you in as that area's default person. */
export function demoUserFor(path: string): string | null {
  if (!demoSignIn()) return null;
  if (path.startsWith("/learn")) return DEFAULT_LEARNER;
  if (path.startsWith("/instructor") || path === "/pilot") return DEFAULT_INSTRUCTOR;
  return null;
}

export const homeOf = (role: Role) => (role === "instructor" ? "/instructor" : "/learn");
