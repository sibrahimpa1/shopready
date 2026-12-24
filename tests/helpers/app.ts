import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { COOKIE, startSession } from "@/lib/auth";
import { resetLimits } from "@/lib/limits";

/** A new empty data folder: the store seeds itself on first use. */
export function freshApp(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "shopready-"));
  process.env.DATA_DIR = dir;
  delete process.env.SHOPREADY_CODES;
  delete process.env.ANTHROPIC_API_KEY;
  resetLimits();
  return dir;
}

type Handler = (req: Request, args?: { params: Promise<Record<string, string>> }) => Promise<Response>;

/** Call a route handler the way the browser would. */
export async function call(
  handler: Handler,
  opts: { as?: string; body?: unknown; form?: FormData; method?: string; headers?: Record<string, string>; params?: Record<string, string> } = {},
): Promise<{ status: number; data: any; res: Response }> {
  const headers: Record<string, string> = { host: "shop.test", ...opts.headers };
  if (opts.as) headers.cookie = `${COOKIE}=${startSession(opts.as).token}`;
  if (opts.body !== undefined) headers["content-type"] ??= "application/json";
  const res = await handler(
    new Request("http://shop.test/api/x", {
      method: opts.method ?? (opts.body !== undefined || opts.form ? "POST" : "GET"),
      headers,
      body: opts.form ?? (opts.body === undefined ? undefined : typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body)),
    }),
    { params: Promise.resolve(opts.params ?? {}) },
  );
  const text = await res.clone().text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, data, res };
}
