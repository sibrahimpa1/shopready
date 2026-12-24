/** The main flows in a real browser against the production build. Run: npm run build && npm run e2e */
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { LOOP_MODEL, readLoopTest, SOLUTION } from "../src/lib/circuit";
import { bestTest, stillFits } from "../src/lib/diagnose";
import { startApp } from "./harness";

const app = await startApp();
const step = async (name: string, fn: () => Promise<void>) => {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    console.error(e);
    await app.close();
    process.exit(1);
  }
};
const signIn = async (page: Page, name: string) => {
  await page.goto(app.base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name }).click();
  await page.waitForURL(/\/(learn|instructor)$/);
};
const point = (page: Page, id: string) => page.locator(`[data-point="${id}"]`);
const join = async (page: Page, a: string, b: string) => {
  await point(page, a).click();
  await point(page, b).click();
};
const nothingWaiting = (page: Page) => page.waitForFunction(() => Object.keys(localStorage).filter((k) => k.startsWith("shopready.outbox.")).every((k) => localStorage.getItem(k) === "[]"));

const { page, go } = await app.open();

await step("sign in from the sheet", () => signIn(page, "Kim Nguyen"));

await step("a round of questions", async () => {
  await go("/learn/practice/questions");
  for (let i = 0; i < 6; i++) {
    await page.locator("main button").first().click();
    await page.getByRole("button", { name: /^(Next|Finish)$/ }).click();
  }
  await page.getByRole("heading", { name: /of 6 right/ }).waitFor();
  await nothingWaiting(page);
});

await step("wire a loop: a dangerous joint is called out, undone, and the rest works", async () => {
  await go("/learn/practice/wire-loop");
  await join(page, "SB", "SW");
  await page.getByText("Line and neutral are joined").waitFor();
  await page.getByRole("alert").getByRole("button", { name: "Undo" }).click();
  for (const [a, b] of SOLUTION) await join(page, a, b);
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByText(/The white carries line/).waitFor();
  await page.getByRole("button", { name: /Tape white, light/ }).click();
  await page.getByRole("button", { name: /Tape white, switch/ }).click();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByText("It works", { exact: true }).waitFor();
});

await step("find a wiring fault by testing, and prove it", async () => {
  await go("/learn/practice/loop-faults");
  const symptom = await page.locator("h1 + p").innerText();
  const readings: { test: string; value: string }[] = [];
  let left = stillFits(LOOP_MODEL, symptom, readings);
  assert.ok(left.length > 0, `no fault fits "${symptom}"`);
  for (let t = bestTest(LOOP_MODEL, left) ?? LOOP_MODEL.tests[0]; ; t = bestTest(LOOP_MODEL, left)!) {
    const { a, b, on } = readLoopTest(t)!;
    await page.getByRole("button", { name: on ? "On" : "Off", exact: true }).click();
    await join(page, a, b);
    const value = await page.locator("ol li").nth(readings.length).locator("span.font-semibold").innerText();
    readings.push({ test: t, value });
    left = stillFits(LOOP_MODEL, symptom, readings);
    if (left.length === 1) break;
  }
  await page.getByLabel(LOOP_MODEL.faults.find((f) => f.id === left[0])!.name, { exact: true }).check();
  await page.getByRole("button", { name: "Answer" }).click();
  await page.getByText("Found and proved").waitFor();
});

await step("a guess without tests is right but not proved", async () => {
  await go("/learn/practice/drain-faults");
  const guess = { "Sewer smell the day after use": "Blocked vent", "Sink empties slowly": "Clogged trap", "Water in the cabinet": "Washer reversed at the trap arm" }[await page.locator("h1 + p").innerText()]!;
  await page.getByLabel(guess).check();
  await page.getByRole("button", { name: "Answer" }).click();
  await page.getByText(/not proved|It was:/).waitFor();
});

await step("build a drain and run water", async () => {
  await go("/learn/practice/sink-drain");
  for (const p of ["Tailpiece", "P-trap (J-bend)", "Trap arm", "Sanitary tee (vented)"]) await page.getByRole("group", { name: "Parts" }).getByRole("button", { name: p, exact: true }).click();
  await page.getByRole("button", { name: "Run water" }).click();
  await page.getByText("2 to fix").waitFor();
  await page.getByText("To the wall", { exact: true }).click();
  await page.getByText("The fitting", { exact: true }).click();
  await page.getByRole("button", { name: "Run water" }).click();
  await page.getByText("It holds").waitFor();
  await nothingWaiting(page);
});

await step("ask: a cited answer, a gap that goes to the instructor, a supervised-only stop", async () => {
  await go("/learn/ask");
  const ask = async (q: string) => {
    await page.getByLabel("Your question").fill(q);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
  };
  await ask("Why does a sink need a trap?");
  await page.getByText(/sewer gas/).first().waitFor();
  await ask("How do I wire a three-way switch?");
  await page.getByText(/No approved page covers this/).waitFor();
  await ask("Can I test a live circuit on my own?");
  await page.getByText(/Supervised-only: live/).waitFor();
});

await step("a learner can't open instructor pages", async () => {
  await go("/instructor");
  await page.getByText("That page is for instructors").waitFor();
});

await step("the instructor approves the missing page and answers", async () => {
  await signIn(page, "J. Alvarez");
  await page.getByRole("button", { name: /three-way switch/ }).click();
  await page.getByLabel("Answer", { exact: true }).fill("Page E2-6 covers it now.");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByRole("button", { name: /three-way switch.*answered/ }).waitFor();
  await go("/instructor/materials");
  await page.getByRole("button", { name: /Three-way switches/ }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByText(/Approved by J. Alvarez/).waitFor();
});

await step("the answer reaches the learner, and the page now backs the question", async () => {
  await signIn(page, "Kim Nguyen");
  await page.getByText("Page E2-6 covers it now.").waitFor();
  await go("/learn/ask");
  await page.getByLabel("Your question").fill("What is a three-way switch circuit?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByRole("link", { name: /E2-6/ }).waitFor();
});

await step("on a phone with no signal: practise, ask, and it all goes out on reconnect", async () => {
  const phone = await app.open({ phone: true });
  await signIn(phone.page, "Grace Obi");
  await phone.page.waitForFunction(async () => !!(await (await caches.open("shopready-pages-v4")).match("/learn/practice/drain-faults")));
  await phone.page.waitForTimeout(1500);
  await phone.ctx.setOffline(true);
  for (const p of ["/learn", "/learn/lesson/E3", "/learn/practice/wire-loop", "/learn/practice/questions"]) {
    await phone.page.goto(app.base + p);
    await phone.page.locator("h1").first().waitFor();
  }
  await phone.page.locator("main button").first().click();
  await phone.page.getByRole("button", { name: /^(Next|Finish)$/ }).waitFor();
  await phone.page.getByText("No signal, 1 to send").waitFor();
  await phone.page.goto(`${app.base}/learn/ask`);
  await phone.page.getByLabel("Your question").fill("Why does a sink need a trap?");
  await phone.page.getByRole("button", { name: "Ask", exact: true }).click();
  await phone.page.getByText("Waiting for signal").waitFor();
  await phone.page.getByText("No signal, 2 to send").waitFor();
  await phone.ctx.setOffline(false);
  await nothingWaiting(phone.page);
  await phone.page.getByText(/sewer gas/).first().waitFor();
});

await step("no errors in the console", async () => assert.deepEqual(app.problems, []));
await app.close();
