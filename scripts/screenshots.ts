/**
 * Walks the whole demo against a running instance (default http://localhost:3240)
 * with the system Chrome: README screenshots in docs/screenshots and the frames
 * of docs/demo.gif. Resets the demo store first.
 * Usage: npm run dev, then npm run screenshots
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright-core";

const BASE = process.env.SCREENSHOT_URL ?? "http://localhost:3240";
const OUT = "docs/screenshots";
const FRAMES = "docs/.frames";
const CHROME =
  process.env.CHROME_PATH ??
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => existsSync(p))!;

rmSync(path.join(process.env.DATA_DIR || ".data", "shopready.json"), { force: true });
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
mkdirSync(FRAMES, { recursive: true });

const frames: { file: string; seconds: number }[] = [];
async function frame(page: Page, seconds = 1.6) {
  const file = path.join(FRAMES, `${String(frames.length).padStart(3, "0")}.png`);
  await page.waitForTimeout(350);
  await page.screenshot({ path: file });
  frames.push({ file, seconds });
}
async function shot(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`✓ ${name}`);
}
async function ask(page: Page, q: string) {
  await page.fill('input[aria-label="Your question"]', q);
  await frame(page, 0.9);
  await page.click('button[aria-label="Send"]');
  await page.waitForFunction(() => !document.querySelector('[aria-label="Tutor is thinking"]'));
  await page.waitForTimeout(500);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 940 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const go = (p: string) => page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });

// Landing + learner home
await go("/");
await shot(page, "landing");
await frame(page, 2.2);
await go("/learn");
await shot(page, "learner-home");
await frame(page, 1.8);

// Tutor: a cited answer, an escalation, a supervised-only stop
await go("/learn/ask");
await ask(page, "Why is there black tape on the white wire?");
await frame(page, 2.4);
await shot(page, "tutor-answer");
await ask(page, "How do I wire a three-way switch?");
await frame(page, 2.4);
await shot(page, "tutor-escalated");
await ask(page, "Can I test a live circuit on my own?");
await frame(page, 2.6);
await shot(page, "tutor-supervised");

// Switch loop: label everything, with the classic mistake on L3
await go("/learn/practice/switch-loop");
await frame(page, 1.2);
const labels: [string, string][] = [
  ["L1", "line"],
  ["L2", "neutral"],
  ["L3", "neutral"],
  ["L4", "switch leg"],
  ["L5", "bond"],
  ["S1", "re-identified line"],
  ["S2", "switch leg"],
  ["S3", "bond"],
];
for (const [wire, label] of labels) {
  await page.locator(`circle[data-wire="${wire}"]`).click();
  await page.getByRole("button", { name: label, exact: true }).click();
  if (wire === "L4" || wire === "S3") await frame(page, 0.8);
}
await page.getByRole("button", { name: /Check my labels/ }).click();
await page.getByText(/of 8 correct/).waitFor();
await page.getByText(/of 8 correct/).scrollIntoViewIfNeeded();
await frame(page, 2.6);
await shot(page, "practice-switch-loop");

// Sink drain without a trap
await go("/learn/practice/sink-drain");
for (const part of ["Tailpiece", "Trap arm", "Sanitary tee (vented)"]) {
  await page.getByRole("button", { name: new RegExp(`^${part.replace(/[()]/g, "\\$&")}`) }).click();
}
await frame(page, 1.2);
await page.getByRole("button", { name: "Check my drain" }).click();
await page.getByText(/Missing trap/).waitFor();
await page.getByText(/Missing trap/).scrollIntoViewIfNeeded();
await frame(page, 2.6);
await shot(page, "practice-sink-drain");

// Instructor: the queue, then approve the three-way page
await go("/instructor");
await frame(page, 2.4);
await shot(page, "instructor-queue");
await go("/instructor/materials");
await shot(page, "instructor-materials");
await frame(page, 1.6);
await page.locator("tr", { hasText: "E2-6" }).getByRole("button", { name: "Approve" }).click();
await page.locator("tr", { hasText: "E2-6" }).getByText("approved").waitFor();
await frame(page, 1.8);

// Back in the app: the same question is now answered from the newly approved page
await go("/learn/ask");
await ask(page, "How do I wire a three-way switch?");
await frame(page, 2.6);
await shot(page, "tutor-after-approval");

// Instructor answers one question
await go("/instructor");
const card = page.locator("div.rounded-2xl", { hasText: "12 gauge" }).last();
await card.locator("input").fill("Use 14 gauge on the practice board: the training breakers are 15 A. We'll cover 12 gauge in E4.");
await card.getByRole("button", { name: "Send answer" }).click();
await page.waitForTimeout(800);

// Pilot readout
await go("/pilot");
await shot(page, "pilot-readout");
await frame(page, 3);
await page.locator("details summary", { hasText: "Table view" }).click();

// Offline: lessons keep working after the first visit
await go("/learn/lesson/E2");
await page.waitForTimeout(1500); // let the service worker cache
await ctx.setOffline(true);
await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForTimeout(800);
await shot(page, "offline-lesson");
await frame(page, 2.4);
await ctx.setOffline(false);

// Phone-sized learner home
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p2 = await phone.newPage();
await p2.goto(`${BASE}/learn`, { waitUntil: "networkidle" });
await p2.screenshot({ path: `${OUT}/mobile-learner-home.png` });
console.log("✓ mobile-learner-home");

await browser.close();

// GIF: ffmpeg concat with per-frame durations, palette pass for clean colours.
const list = frames.map((f) => `file '${path.resolve(f.file)}'\nduration ${f.seconds}`).join("\n") + `\nfile '${path.resolve(frames.at(-1)!.file)}'\n`;
writeFileSync(path.join(FRAMES, "list.txt"), list);
execFileSync("ffmpeg", [
  "-y",
  "-loglevel",
  "error",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  path.join(FRAMES, "list.txt"),
  "-vf",
  "fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
  "docs/demo.gif",
]);
rmSync(FRAMES, { recursive: true, force: true });
console.log(`✓ docs/demo.gif (${frames.length} frames)`);
