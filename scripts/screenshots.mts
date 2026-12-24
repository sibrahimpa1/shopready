/** README screenshots, taken from the production build with fresh demo data. Run: npm run build && npm run screenshots */
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import type { Page } from "playwright-core";
import { startApp } from "../e2e/harness";
import { SOLUTION } from "../src/lib/circuit";

const OUT = "docs/screenshots";
mkdirSync(OUT, { recursive: true });
const app = await startApp();
const as = async (page: Page, user: string) => {
  await page.goto(app.base);
  await page.evaluate((user) => fetch("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user }) }), user);
};

// ---- phone
const phone = await app.open({ phone: true });
const p = phone.page;
const shot = async (name: string) => {
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/phone-${name}.png` });
};
const wire = async (joints: typeof SOLUTION) => {
  for (const [a, b] of joints) {
    await p.locator(`[data-point="${a}"]`).click();
    await p.locator(`[data-point="${b}"]`).click();
  }
};
await as(p, "kim");
await phone.go("/learn");
await shot("today");

await phone.go("/learn/practice/wire-loop");
await wire(SOLUTION.slice(0, 3));
await p.evaluate(() => scrollTo(0, 0));
await shot("wire-loop");
await wire(SOLUTION.slice(3));
await p.getByRole("button", { name: "Check" }).click();
await p.getByRole("table").evaluate((e) => e.parentElement!.scrollIntoView({ block: "start" }));
await shot("loop-checked");

await phone.go("/learn/practice/loop-faults");
for (let i = 0; i < 2; i++) await p.getByRole("button", { name: "Suggest a test" }).click();
await p.locator("[data-point=LS]").evaluate((e) => e.scrollIntoView({ block: "center" }));
await shot("fault");

await phone.go("/learn/practice/sink-drain");
for (const part of ["Tailpiece", "S-trap bend"]) await p.getByRole("group", { name: "Parts" }).getByRole("button", { name: part, exact: true }).click();
await p.getByRole("button", { name: "Run water" }).click();
await p.evaluate(() => scrollTo(0, 0));
await shot("drain");

await phone.go("/learn/ask");
for (const [n, q] of ["Why does a sink need a trap?", "Can I test a live circuit on my own?"].entries()) {
  await p.getByLabel("Your question").fill(q);
  await p.getByRole("button", { name: "Ask", exact: true }).click();
  await p.getByText("just now").nth(n).waitFor();
}
await shot("ask");

// ---- instructor
const { page, go } = await app.open({ width: 1400, height: 1000 });
await as(page, "j-alvarez");
await go("/instructor");
await page.screenshot({ path: `${OUT}/overview.png` });
await page.getByRole("button", { name: /^Isla Fraser, Wire a switch loop:/ }).click();
await page.getByRole("region", { name: "Board" }).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 90));
await page.mouse.move(0, 0);
await page.screenshot({ path: `${OUT}/board.png` });
await page.getByRole("button", { name: /^Kim Nguyen, Wire a switch loop:/ }).click();
await page.getByText(/^\d earlier$/).first().click();
await page.getByRole("button", { name: /^Replay: The lamp holder/ }).first().click();
await page.getByRole("dialog").getByRole("list", { name: "Steps" }).waitFor();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/replay.png` });
await page.keyboard.press("Escape");
await go("/instructor/session");
await page.screenshot({ path: `${OUT}/session.png` });
await go("/instructor/materials");
await page.getByRole("button", { name: "Why every fixture needs a trap" }).click();
await page.getByRole("button", { name: "Change" }).click();
const text = page.getByLabel("Text");
await text.fill((await text.inputValue()).replace("lets sewer gas into the building", "lets sewer gas into the room"));
await page.getByRole("button", { name: "Save draft" }).click();
await page.getByText(/to correct$/).waitFor();
await page.evaluate(() => scrollTo(0, 0));
await page.screenshot({ path: `${OUT}/review.png` });

// ---- four phones side by side
const strip = await app.browser.newPage({ viewport: { width: 1640, height: 884 } });
const img = (n: string) => `<img width="390" height="844" style="border-radius:32px;box-shadow:0 10px 40px rgb(60 35 15 / 0.18)" src="data:image/png;base64,${readFileSync(`${OUT}/phone-${n}.png`).toString("base64")}">`;
await strip.setContent(`<body style="margin:0;padding:20px;display:flex;gap:13px;background:#f1e7db">${["today", "wire-loop", "fault", "ask"].map(img).join("")}</body>`);
await strip.screenshot({ path: `${OUT}/phones.png` });
if (!process.env.KEEP) for (const n of ["today", "wire-loop", "loop-checked", "fault", "drain", "ask"]) rmSync(`${OUT}/phone-${n}.png`);

if (app.problems.length) console.error(app.problems);
await app.close();
