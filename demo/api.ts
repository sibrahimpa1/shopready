/**
 * Stands in for the server: a call to /api/... runs the app's own route handler here in the page.
 * Access checks, validation and error replies are the handlers' own.
 */
import { COOKIE } from "@/lib/auth";

type Handler = (req: Request, args: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
export type Routes = Record<string, () => Promise<unknown>>; // file path -> module

/** The signed-in person, per tab. Null: nobody yet. Empty: signed out. */
export interface Session {
  read(): string | null;
  write(token: string): void;
}

/** "/src/app/api/pages/[id]/route.ts" -> matches "/api/pages/E1-1" with { id: "E1-1" } */
export function matcher(files: string[], tail: RegExp) {
  const table = files.map((file) => {
    const path = file.replace(/^.*?\/app(?=\/)/, "").replace(tail, "") || "/";
    const names: string[] = [];
    const source = path.replace(/[.]/g, "\\.").replace(/\[(\w+)\]/g, (_, n) => (names.push(n), "([^/]+)"));
    return { file, names, re: new RegExp(`^${source}$`) };
  });
  // Fixed paths win over [id].
  table.sort((a, b) => a.names.length - b.names.length);
  return (path: string) => {
    for (const { file, names, re } of table) {
      const m = re.exec(path);
      if (m) return { file, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
    }
    return null;
  };
}

// Browsers hide Set-Cookie on a response, even one made in the page: keep a note of it.
const cookies = new WeakMap<Response, string>();
const nativeJson = Response.json;
Response.json = (data: unknown, init?: ResponseInit) => {
  const res = nativeJson.call(Response, data, init);
  const cookie = new Headers(init?.headers).get("set-cookie");
  if (cookie) cookies.set(res, cookie);
  return res;
};

export function standIn(routes: Routes, session: Session, origin: string) {
  const match = matcher(Object.keys(routes), /\/route\.ts$/);
  return async (path: string, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(path, origin);
    const found = match(url.pathname);
    if (!found) return Response.json({ error: "Nothing here." }, { status: 404 });
    const sent = new Request(url, init);
    const handler = ((await routes[found.file]()) as Record<string, Handler>)[sent.method];
    if (!handler) return new Response(null, { status: 405 });

    // The headers a browser adds on the way out. A Request won't take them, so they sit beside it.
    const headers = new Headers(sent.headers);
    headers.set("host", url.host);
    headers.set("sec-fetch-site", "same-origin");
    if (sent.method !== "GET") headers.set("origin", url.origin);
    const token = session.read();
    if (token) headers.set("cookie", `${COOKIE}=${token}`);
    const bytes = new Uint8Array(await sent.arrayBuffer());
    const req = { url: sent.url, method: sent.method, headers, signal: sent.signal, body: bytes.length ? new Response(bytes).body : null } as Request;

    const res = await handler(req, { params: Promise.resolve(found.params) });
    const cookie = cookies.get(res);
    if (cookie?.startsWith(`${COOKIE}=`)) session.write(cookie.slice(COOKIE.length + 1).split(";")[0]);
    return res;
  };
}
