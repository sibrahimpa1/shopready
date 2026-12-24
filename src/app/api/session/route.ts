import { z } from "zod";
import { failure, HttpError, json, readBody } from "@/lib/api";
import { COOKIE, endSession, homeOf, readCookie, signIn, startSession } from "@/lib/auth";

function setCookie(req: Request, token: string, expires: Date): Record<string, string> {
  const https = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol).startsWith("https");
  return { "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expires.toUTCString()}${https ? "; Secure" : ""}` };
}

const Body = z.object({ user: z.string().min(1).max(40), code: z.string().max(200).optional() });

function fromOurPages(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") throw new HttpError(403, "Open ShopReady itself to sign in.");
}

export async function POST(req: Request) {
  try {
    fromOurPages(req);
    if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) throw new HttpError(415, "Send JSON.");
    let data: unknown = null;
    try {
      data = JSON.parse(new TextDecoder().decode(await readBody(req, 2_000)));
    } catch (e) {
      if (e instanceof HttpError) throw e;
    }
    const parsed = Body.safeParse(data);
    if (!parsed.success) throw new HttpError(400, "Pick a name from the list.");
    const result = signIn(parsed.data.user, parsed.data.code);
    if (!result.ok) throw new HttpError(result.status, result.error);
    const old = readCookie(req.headers.get("cookie"));
    if (old) endSession(old);
    const { token, expires } = startSession(result.user.id);
    return json({ user: result.user, home: homeOf(result.user.role) }, 200, setCookie(req, token, expires));
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(req: Request) {
  try {
    fromOurPages(req);
    const token = readCookie(req.headers.get("cookie"));
    if (token) endSession(token);
    return json({ ok: true }, 200, setCookie(req, "", new Date(0)));
  } catch (e) {
    return failure(e);
  }
}
