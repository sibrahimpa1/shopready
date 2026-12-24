import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, demoUserFor, startSession, userFromToken } from "@/lib/auth";

/** Content policy with a per-request nonce, and the demo's one-tap sign-in for people following a link. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);

  let fresh: { token: string; expires: Date } | null = null;
  const demoUser = demoUserFor(request.nextUrl.pathname);
  if (demoUser && !userFromToken(request.cookies.get(COOKIE)?.value)) {
    fresh = startSession(demoUser);
    const others = request.cookies.getAll().filter((c) => c.name !== COOKIE).map((c) => `${c.name}=${c.value}`);
    headers.set("cookie", [...others, `${COOKIE}=${fresh.token}`].join("; "));
  }

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", csp);
  if (fresh) response.cookies.set(COOKIE, fresh.token, cookieOptions(request, fresh.expires));
  return response;
}

function cookieOptions(request: NextRequest, expires: Date) {
  const https = (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol).startsWith("https");
  return { httpOnly: true, sameSite: "lax" as const, secure: https, path: "/", expires };
}

export const config = {
  matcher: [{ source: "/((?!api|_next/static|_next/image|icon.svg|sw.js|manifest.webmanifest).*)" }],
};
