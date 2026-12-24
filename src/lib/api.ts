/** Every API route goes through here: who is asking, from where, how much, and what they may see on failure. */
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { Role, User } from "@/content/roster";
import { readCookie, userFromToken } from "./auth";
import { allow } from "./limits";
import { SENDER } from "./sender";
import { Conflict } from "./store";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });

/** Read a body but stop at the limit, whatever Content-Length claims. */
export async function readBody(req: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new HttpError(413, "That's too big.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new HttpError(413, "That's too big.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** Cookies travel with requests other sites trigger, so writes must come from our own pages. */
function sameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get("host") ?? new URL(req.url).host);
  } catch {
    return false;
  }
}

export interface Ctx<B> {
  req: Request;
  user: User;
  body: B;
  params: Record<string, string>;
}

interface Options<B> {
  role?: Role; // leave out for "anyone signed in"
  body?: z.ZodType<B>;
  bad?: string; // what to say when the body doesn't fit
  max?: number;
  perMinute?: number;
}

type RouteArgs = { params: Promise<Record<string, string>> };

export function route<B = undefined>(opts: Options<B>, fn: (ctx: Ctx<B>) => Response | Promise<Response>) {
  return async (req: Request, args?: RouteArgs): Promise<Response> => {
    try {
      if (req.method !== "GET" && !sameOrigin(req)) throw new HttpError(403, "Open ShopReady itself to do this.");
      const user = userFromToken(readCookie(req.headers.get("cookie")));
      if (!user) throw new HttpError(401, "Sign in first.");
      // Tabs share a cookie: work queued by one person must not go in under whoever signed in after them.
      const sender = req.headers.get(SENDER);
      if (sender && sender !== user.id) throw new HttpError(401, "Someone else is signed in here now.");
      if (opts.role && user.role !== opts.role) throw new HttpError(403, `Only ${opts.role === "instructor" ? "an instructor" : "a learner"} can do this.`);
      if (opts.perMinute && !allow(`${req.method}:${new URL(req.url).pathname}:${user.id}`, opts.perMinute, 60_000))
        throw new HttpError(429, "Too many at once. Try again in a minute.");
      let body = undefined as B;
      if (opts.body) {
        if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) throw new HttpError(415, "Send JSON.");
        const raw = new TextDecoder().decode(await readBody(req, opts.max ?? 32_000));
        let data: unknown = null;
        try {
          data = JSON.parse(raw);
        } catch {
          /* fails validation below */
        }
        const parsed = opts.body.safeParse(data);
        if (!parsed.success) throw new HttpError(400, opts.bad ?? "That request doesn't look right.");
        body = parsed.data;
      }
      return await fn({ req, user, body, params: (await args?.params) ?? {} });
    } catch (e) {
      return failure(e);
    }
  };
}

export function failure(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  if (e instanceof Conflict) return json({ error: e.message }, 409);
  const ref = randomUUID().slice(0, 8);
  console.error(`[${ref}]`, e instanceof Error ? (e.stack ?? e.message) : "unknown error");
  return json({ error: `Something went wrong. Reference ${ref}.` }, 500);
}
