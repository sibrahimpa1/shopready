/** What only the static demo has to get right: addresses, tabs, storage, offline and updates. Run: npm run demo && npm run demo:e2e */
import assert from "node:assert/strict";
import { cpSync, globSync, mkdtempSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import type { BrowserContext, Page } from "playwright-core";
import { serveDemo } from "../demo/serve";
import { launch } from "./harness";

const port = Number(process.env.E2E_PORT ?? 3249);
const origin = `http://localhost:${port}`;
const base = `${origin}/shopready`;
let folder = path.resolve("demo-dist");
const server = await serveDemo(port, () => folder);
const browser = await launch();
const problems: string[] = [];
const finish = async () => {
  await browser.close();
  server.closeAllConnections();
  server.close();
};

const step = async (name: string, fn: () => Promise<void> | void) => {
  try {
    await fn();
    assert.deepEqual(problems, []);
    console.log(`ok   ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    console.error(e);
    await finish();
    process.exit(1);
  }
};

function watch(ctx: BrowserContext, expected = /^$/) {
  ctx.on("page", (page) => {
    page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
    page.on("console", (m) => m.type() === "error" && !expected.test(m.text()) && problems.push(`${page.url()} ${m.text()}`));
  });
  ctx.on("requestfailed", (r) => !/ERR_ABORTED/.test(r.failure()?.errorText ?? "") && problems.push(`${r.url()} ${r.failure()?.errorText}`));
  ctx.on("request", (r) => !r.url().startsWith(`${base}/`) && !/^(blob|data):/.test(r.url()) && problems.push(`asked for ${r.url()}`));
}
const wide = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: "reduce" });
  watch(ctx);
  return ctx;
};
const go = (page: Page, p: string) => page.goto(base + p, { waitUntil: "networkidle" });
const person = (page: Page, name: string) => page.locator("header summary", { hasText: name }).waitFor();
const files = globSync("**/*", { cwd: folder }).filter((f) => statSync(path.join(folder, f)).isFile());

await step("nothing private or unneeded is in the files", () => {
  for (const f of files) {
    assert.ok(!f.endsWith(".map"), f);
    if (!/\.(js|css|html|webmanifest|svg)$/.test(f)) continue;
    const text = readFileSync(path.join(folder, f), "utf8");
    for (const bad of [/\/Users\//, /\/home\/runner/, /sourceMappingURL/, /@gmail/, /sk-ant/, /anthropic/i]) assert.doesNotMatch(text, bad, `${f} ${bad}`);
  }
});

const ctx = await wide();
const page = await ctx.newPage();

await step("opens on the board, signed in, light enough", async () => {
  const loaded: string[] = [];
  const note = (r: { url(): string }) => void loaded.push(new URL(r.url()).pathname);
  ctx.on("request", note);
  await go(page, "/");
  await person(page, "J. Alvarez");
  assert.equal(page.url(), `${base}/instructor/`);
  await page.getByRole("button", { name: /^Grace Obi, Wire a switch loop:/ }).waitFor();
  ctx.off("request", note);
  const size = loaded.filter((p) => p.includes("/assets/")).reduce((n, p) => n + gzipSync(readFileSync(path.join(folder, p.slice("/shopready/".length)))).length, 0);
  console.log(`     first load ${Math.round(size / 1024)} KB`);
  assert.ok(size < 750 * 1024, `first load is ${size}`);
});

await step("a phone opens on the learner's day", async () => {
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  watch(phone);
  const p = await phone.newPage();
  await go(p, "/");
  await person(p, "Kim Nguyen");
  assert.equal(p.url(), `${base}/learn/`);
  await phone.close();
});

await step("every address opens directly and reloads", async () => {
  const addresses = files.filter((f) => f.endsWith("index.html") && f !== "index.html").map((f) => `/${path.dirname(f)}`);
  assert.ok(addresses.length > 20);
  for (const a of addresses) {
    const fresh = await wide();
    const p = await fresh.newPage();
    for (const res of [await go(p, a), await p.reload({ waitUntil: "networkidle" })]) assert.equal(res!.status(), 200, a);
    await p.locator("header summary").waitFor();
    assert.equal(p.url(), `${base}${a}/`);
    assert.notEqual(await p.title(), "ShopReady", a);
    assert.equal(await p.getByText(/Nothing here|didn't load/).count(), 0, a);
    await fresh.close();
  }
});

await step("an address that doesn't exist says so", async () => {
  const lost = await browser.newContext();
  watch(lost, /status of 404/);
  const p = await lost.newPage();
  assert.equal((await go(p, "/learn/lesson/E9"))!.status(), 404);
  await p.getByRole("heading", { name: "Nothing here" }).waitFor();
  await p.getByRole("link", { name: "Back to the start" }).click();
  await p.getByRole("button", { name: "Kim Nguyen" }).waitFor();
  await lost.close();
});

const learner = await ctx.newPage();
await step("a learner and an instructor side by side: practice shows on the board, a published session reaches the learner", async () => {
  await go(learner, "/learn/practice/questions");
  await person(learner, "Kim Nguyen");
  await person(page, "J. Alvarez");
  const cells = () => page.getByRole("button", { name: /^Kim Nguyen, / }).evaluateAll((all) => all.map((c) => c.getAttribute("aria-label")).join());
  const trail = async () => {
    for (const c of await page.getByRole("button", { name: /^Kim Nguyen, / }).all()) {
      await c.click();
      if (await page.getByText("just now").count()) return true;
    }
    return false;
  };
  await cells();
  assert.equal(await trail(), false);
  await learner.locator("main button").first().click();
  await learner.waitForFunction(() => Object.keys(localStorage).filter((k) => k.startsWith("shopready.outbox.")).every((k) => localStorage.getItem(k) === "[]"));
  await page.waitForTimeout(500);
  assert.equal(await trail(), true, "the answer isn't on the board");

  await go(learner, "/learn");
  await go(page, "/instructor/session");
  await page.getByRole("button", { name: "Publish" }).click();
  await page.getByText(/Published for/).waitFor();
  await learner.getByText(/^In the shop, /).waitFor(); // no reload on this side
});

await step("two tabs writing at once lose nothing", async () => {
  const ask = (p: Page, tag: string) =>
    p.evaluate(async (tag) => {
      const sent = Array.from({ length: 8 }, (_, n) =>
        fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: crypto.randomUUID(), question: `Where do I park a forklift ${tag}${n}?` }) }),
      );
      return (await Promise.all(sent)).map((r) => r.status);
    }, tag);
  const other = await ctx.newPage();
  await go(other, "/learn/ask");
  for (const s of (await Promise.all([ask(learner, "a"), ask(other, "b")])).flat()) assert.equal(s, 200);
  const all = await other.evaluate(async () => ((await (await fetch("/api/questions")).json()).questions as { question: string }[]).filter((q) => q.question.includes("forklift")).map((q) => q.question));
  assert.equal(new Set(all).size, 16);
  await other.close();
});

await step("a photo of the board reaches the instructor", async () => {
  await go(learner, "/learn/practice/switch-loop");
  const png = await learner.screenshot({ clip: { x: 0, y: 0, width: 200, height: 120 } });
  await learner.locator("input[type=file]").setInputFiles({ name: "board.png", mimeType: "image/png", buffer: png });
  await learner.getByText("Sent to your instructor").waitFor();
  await go(page, "/instructor/questions");
  await page.getByRole("button", { name: /Check the labels/ }).first().click();
  const img = page.getByRole("img", { name: /Board photo from/ });
  await img.waitFor();
  assert.equal(await img.evaluate((i: HTMLImageElement) => i.naturalWidth), 200);
});

await step("back, forward and links into a page", async () => {
  await go(learner, "/learn");
  await learner.getByRole("navigation", { name: "Places" }).first().getByRole("link", { name: "Lessons" }).click();
  await learner.waitForURL(/\/learn\/pages\/$/);
  await learner.goBack();
  await learner.waitForURL(/\/learn\/$/);
  await learner.goForward();
  await learner.waitForURL(/\/learn\/pages\/$/);
  await go(learner, "/learn/lesson/E2#E2-3");
  await learner.waitForFunction(() => document.querySelector(":target")?.id === "E2-3" && document.querySelector(":target")!.getBoundingClientRect().top < 200);
});

await step("switching person, and closing the tabs keeps the shop as it was", async () => {
  await learner.locator("header summary").click();
  await learner.getByRole("button", { name: "Switch person" }).click();
  await learner.getByRole("button", { name: "Grace Obi" }).click();
  await person(learner, "Grace Obi");
  await learner.reload({ waitUntil: "networkidle" });
  await person(learner, "Grace Obi");
  const again = await ctx.newPage();
  await go(again, "/instructor/questions");
  await again.getByRole("button", { name: /forklift/ }).first().waitFor();
  await again.close();
});

await step("the demo can be put back to the start", async () => {
  await go(page, "/instructor/safety");
  const reset = page.getByRole("button", { name: "Put it back to the start" });
  if (!(await reset.count())) await go(page, "/pilot");
  await reset.click();
  await page.waitForTimeout(500);
  await go(page, "/instructor/questions");
  await page.getByRole("button", { name: /three-way|\?/ }).first().waitFor();
  assert.equal(await page.getByRole("button", { name: /forklift/ }).count(), 0);
});

await step("an update shows on the next load, open pages keep working, and other projects here are left alone", async () => {
  await go(learner, "/learn");
  await learner.waitForFunction(async () => !!navigator.serviceWorker.controller && !!(await caches.match("/shopready/")));
  await learner.evaluate(async () => {
    localStorage.setItem("other-project", "1");
    await (await caches.open("other-project-v1")).put("/other/", new Response("theirs"));
  });
  assert.equal(await learner.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.scope), `${base}/`);

  // The next release: every file has a new name.
  const next = path.join(mkdtempSync(path.join(tmpdir(), "shopready-demo-")), "v2");
  cpSync(folder, next, { recursive: true });
  renameSync(path.join(next, "assets"), path.join(next, "assets", "..", "tmp"));
  cpSync(path.join(next, "tmp"), path.join(next, "assets", "v2"), { recursive: true });
  for (const f of files.filter((f) => /\.(js|css|html)$/.test(f))) {
    const at = path.join(next, f.startsWith("assets/") ? f.replace("assets/", "assets/v2/") : f);
    let text = readFileSync(at, "utf8").replaceAll(/assets\/(?=[\w-]+\.)/g, "assets/v2/");
    if (f.endsWith("html")) text = text.replace("<title>", '<meta name="release" content="2"><title>');
    if (f === "sw.js") text = text.replace(/VERSION = "\w+"/, 'VERSION = "two"');
    writeFileSync(at, text);
  }
  folder = next;

  // Still on the old release, opening a part it hasn't loaded yet.
  await learner.getByRole("navigation", { name: "Places" }).first().getByRole("link", { name: "Lessons" }).click();
  await learner.getByRole("link", { name: /Next|lesson|./ }).first().waitFor();
  await learner.waitForURL(/\/learn\/pages\/$/);

  await learner.reload({ waitUntil: "networkidle" });
  assert.equal(await learner.locator("meta[name=release]").getAttribute("content"), "2");
  await person(learner, "Grace Obi");
  await learner.waitForFunction(async () => (await caches.keys()).filter((k) => k.startsWith("shopready-demo-")).join() === "shopready-demo-two");
  assert.equal(await learner.evaluate(async () => `${localStorage.getItem("other-project")} ${await (await caches.match("/other/"))!.text()}`), "1 theirs");
});

await step("a browser that stores nothing still runs it", async () => {
  const strict = await wide();
  // As text: the test runner adds helpers to functions that the page doesn't have.
  await strict.addInitScript('for (const k of ["indexedDB", "localStorage", "sessionStorage"]) Object.defineProperty(window, k, { get() { throw new DOMException("blocked", "SecurityError"); } });');
  const p = await strict.newPage();
  await go(p, "/");
  await person(p, "J. Alvarez");
  await strict.close();
});

await finish();
