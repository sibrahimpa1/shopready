/**
 * Starts the production build on its own port with an empty data folder and drives it with the installed Chrome.
 * With E2E_TARGET=demo it serves the static demo instead, so the same flows check both.
 */
import { spawn } from "node:child_process";
import { existsSync, globSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { serveDemo } from "../demo/serve";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";

/** CHROME_PATH, an installed Chrome, or a browser Playwright downloaded earlier. */
function findChrome(): string {
  const cache = path.join(homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache", "ms-playwright");
  const found = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    ...(existsSync(cache) ? globSync("chromium_headless_shell-*/*/chrome-headless-shell", { cwd: cache }).sort().reverse().map((f) => path.join(cache, f)) : []),
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error("No Chrome found. Set CHROME_PATH.");
  return found;
}

export interface App {
  base: string;
  browser: Browser;
  problems: string[];
  /** The page where you pick who you are. */
  sheet: string;
  /** Wait until the learner pages are kept for offline. */
  saved(page: Page): Promise<unknown>;
  open(opts?: { width?: number; height?: number; phone?: boolean }): Promise<{ ctx: BrowserContext; page: Page; go(p: string): Promise<void>; offline(on: boolean): Promise<void> }>;
  close(): Promise<void>;
}

export const launch = () => chromium.launch({ executablePath: findChrome(), headless: true });

const DEMO = process.env.E2E_TARGET === "demo";

async function startServer(port: number): Promise<() => void> {
  if (DEMO) {
    const server = await serveDemo(port);
    return () => (server.closeAllConnections(), server.close());
  }
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: { ...process.env, DATA_DIR: mkdtempSync(path.join(tmpdir(), "shopready-e2e-")), ANTHROPIC_API_KEY: "", SHOPREADY_CODES: "" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  process.on("exit", () => server.kill());
  for (let i = 0; ; i++) {
    if (await fetch(`http://localhost:${port}/api/health`).then((r) => r.ok, () => false)) break;
    if (i > 100 || server.exitCode !== null) throw new Error("The app didn't start. Run npm run build first.");
    await new Promise((r) => setTimeout(r, 150));
  }
  return () => void server.kill();
}

export async function startApp(port = Number(process.env.E2E_PORT ?? 3249)): Promise<App> {
  const base = `http://localhost:${port}${DEMO ? "/shopready" : ""}`;
  const stop = await startServer(port);
  const browser = await launch();
  const problems: string[] = [];
  return {
    base,
    browser,
    problems,
    sheet: DEMO ? `${base}/?people` : base,
    saved: DEMO
      ? (page) => page.waitForFunction(async () => !!(await caches.match("/shopready/")) && !!navigator.serviceWorker.controller)
      : (page) => page.waitForFunction(async () => !!(await (await caches.open("shopready-pages-v4")).match("/learn/practice/drain-faults"))),
    async open({ width = 1400, height = 900, phone = false } = {}) {
      const ctx = await browser.newContext({
        viewport: phone ? { width: 390, height: 844 } : { width, height },
        ...(phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}),
        reducedMotion: "reduce",
      });
      const page = await ctx.newPage();
      let cut = false;
      page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
      page.on("console", (m) => {
        // With the connection cut on purpose, the browser logs every request that failed.
        const expected = cut ? /net::ERR_|Failed to fetch RSC/ : /Failed to fetch RSC|status of 4\d\d/;
        if (m.type() === "error" && !expected.test(m.text())) problems.push(`${page.url()} ${m.text()}`);
      });
      return {
        ctx,
        page,
        go: async (p: string) => void (await page.goto(base + p, { waitUntil: "networkidle" })),
        offline: async (on: boolean) => {
          if (on) cut = true;
          await ctx.setOffline(on);
          if (!on) cut = false;
        },
      };
    },
    async close() {
      await browser.close();
      stop();
    },
  };
}
