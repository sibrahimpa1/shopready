/** The main flows in a real browser. Run: npm run build && npm run e2e, or npm run demo && npm run demo:e2e for the static demo. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  await page.goto(app.sheet, { waitUntil: "networkidle" });
  await page.getByRole("button", { name }).click();
  await page.waitForURL(/\/(learn|instructor)\/?$/);
};
const point = (page: Page, id: string) => page.locator(`[data-point="${id}"]`);
const join = async (page: Page, a: string, b: string) => {
  await point(page, a).click();
  await point(page, b).click();
};
const nothingWaiting = (page: Page) => page.waitForFunction(() => Object.keys(localStorage).filter((k) => k.startsWith("shopready.outbox.")).every((k) => localStorage.getItem(k) === "[]"));

const violations: string[] = [];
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
  // Back to before the bond went on, then forward again.
  await page.getByRole("button", { name: "Step through" }).click();
  const steps = page.getByRole("dialog", { name: "Step through" });
  await steps.getByText("Checked: 1 to fix").first().waitFor();
  await steps.getByLabel("Step", { exact: true }).fill("5");
  await steps.getByText(`6/${SOLUTION.length + 1}`).waitFor();
  await steps.getByRole("button", { name: "Carry on from here" }).click();
  await steps.waitFor({ state: "detached" });
  await join(page, ...SOLUTION[6]);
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
  await go("/instructor/questions");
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

await step("a shop check moves the board, and can be undone", async () => {
  await signIn(page, "J. Alvarez");
  const cell = page.getByRole("button", { name: /^Grace Obi, Wire a switch loop:/ });
  await cell.click();
  await page.getByLabel("Seen in the shop").fill("Wired it clean, taped both ends");
  await page.getByRole("button", { name: "Passed" }).click();
  await page.getByText("Wired it clean, taped both ends").waitFor();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByText("Wired it clean, taped both ends").waitFor({ state: "detached" });
});

await step("replay a learner's attempt, then the same slip by someone else", async () => {
  await page.getByRole("button", { name: /^Kim Nguyen, Wire a switch loop:/ }).click();
  await page.getByRole("button", { name: /^Replay: The white carries line/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "Replay" });
  await dialog.getByRole("heading", { name: "Kim Nguyen" }).waitFor();
  await dialog.getByText("Checked: 1 to fix").first().waitFor(); // opens where it went wrong
  await dialog.getByRole("button", { name: "Play" }).click();
  await dialog.getByText(`3/${SOLUTION.length + 1}`).waitFor();
  await dialog.getByRole("button", { name: "Pause" }).click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  assert.match((await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) ?? "", /^Replay: /);

  await page.getByRole("button", { name: /^Hassan .*, Build a sink drain:/ }).click();
  await page.getByRole("button", { name: /^Replay: The washers are backwards/ }).first().click();
  await dialog.getByText("Ran water: 1 to fix").first().waitFor();
  await dialog.getByRole("button", { name: /^Replay Ben/ }).click();
  await dialog.getByRole("heading", { name: /^Ben/ }).waitFor();
  await dialog.getByRole("button", { name: /^Replay Hassan/ }).waitFor();
  await dialog.getByRole("button", { name: "Close" }).click();
  await dialog.waitFor({ state: "detached" });
});

await step("a permit needs everything in place, then shows up for the learner", async () => {
  for (const seen of ["Wired it clean, taped both ends", "Again, without help"]) {
    await page.getByRole("button", { name: /^Amara Diallo, Wire a switch loop:/ }).click();
    await page.getByLabel("Seen in the shop").fill(seen);
    await page.getByRole("button", { name: "Passed" }).click();
    await page.getByText(seen).waitFor();
  }
  for (const skill of ["Lock out and tag", "Test for dead"]) {
    await page.getByRole("button", { name: new RegExp(`^Amara Diallo, ${skill}:`) }).click();
    await page.getByLabel("Seen in the shop").fill("Talked me through it");
    await page.getByRole("button", { name: "Passed" }).click();
    await page.getByText("Talked me through it").waitFor();
  }
  await page.getByText("Everything is in place").first().waitFor();
  for (const c of ["Loop checked before power", "I run the training panel", "I stay at the board"]) await page.getByLabel(c).check();
  await page.getByRole("button", { name: "Give permit" }).click();
  await page.getByText(/J. Alvarez, until/).waitFor();
});

await step("plan the session, move someone, publish it", async () => {
  await go("/instructor/session");
  await page.getByRole("button", { name: "2", exact: true }).first().click();
  await page.getByLabel(/^Move /).first().selectOption("out");
  await page.getByRole("button", { name: "Suggest again" }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await page.getByText(/Published for/).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("main [role=alert]").innerText({ timeout: 300 }).catch(() => ""), "");
  // A week later instead: the first day must not stand as well.
  const was = await page.getByLabel("Day").inputValue();
  const later = new Date(Date.parse(was) + 7 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Day").fill(later);
  await page.getByRole("button", { name: "Move session" }).click();
  await page.getByRole("button", { name: "Cancel session" }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.getByLabel("Day").inputValue(), later);
});

await step("change a page: see what rests on it, approve, and the learner gets the correction", async () => {
  await go("/instructor/materials");
  await page.getByRole("button", { name: "Why every fixture needs a trap" }).click();
  await page.getByRole("button", { name: "Change" }).click();
  const text = page.getByLabel("Text");
  await text.fill((await text.inputValue()).replace("lets sewer gas into the building", "lets sewer gas into the room"));
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByText(/to correct$/).waitFor();
  for (const box of await page.locator("fieldset input[type=checkbox]").all()) await box.check();
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByText(/corrected/).waitFor();
  await signIn(page, "Kim Nguyen");
  await page.getByText(/Corrected, page P1-2 changed/).waitFor();
  await signIn(page, "Amara Diallo");
  await page.getByText(/With J. Alvarez, until/).waitFor();
  await page.getByText(/^In the shop, /).waitFor();
});

await step("on a phone with no signal: practise, ask, and it all goes out on reconnect", async () => {
  const phone = await app.open({ phone: true });
  await signIn(phone.page, "Grace Obi");
  await app.saved(phone.page);
  await phone.page.waitForTimeout(1500);
  await phone.offline(true);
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
  await phone.offline(false);
  await nothingWaiting(phone.page);
  await phone.page.getByText(/sewer gas/).first().waitFor();
});

await step("every page passes the accessibility rules and fits the screen", async () => {
  const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
  const learner = ["/learn", "/learn/practice", "/learn/practice/questions", "/learn/practice/wire-loop", "/learn/practice/loop-faults", "/learn/practice/switch-loop", "/learn/practice/sink-drain", "/learn/practice/drain-faults", "/learn/ask", "/learn/pages", "/learn/lesson/E2"];
  const teacher = ["/instructor", "/instructor/session", "/instructor/questions", "/instructor/materials", "/pilot", "/instructor/safety"];
  for (const width of [1400, 1024, 390]) {
    const view = await app.open(width === 390 ? { phone: true } : { width });
    for (const [name, paths] of [["Kim Nguyen", learner], ["J. Alvarez", teacher]] as const) {
      await signIn(view.page, name);
      for (const p of paths) {
        await view.go(p);
        const wide = await view.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(wide <= 0, `${p} is ${wide}px too wide at ${width}`);
        if (p === "/instructor/session") assert.deepEqual(await view.page.locator("main [role=alert]").allInnerTexts(), []);
        if (p === "/instructor") {
          // With a replay open over it.
          await view.page.getByRole("button", { name: /^Kim Nguyen, Wire a switch loop:/ }).click();
          await view.page.getByRole("button", { name: /^Replay: / }).first().click();
          await view.page.getByRole("dialog").getByRole("list", { name: "Steps" }).waitFor();
          const over = await view.page.getByRole("dialog").evaluate((d) => Math.max(d.scrollWidth - d.clientWidth, d.getBoundingClientRect().right - innerWidth, d.getBoundingClientRect().bottom - innerHeight));
          assert.ok(over <= 0, `the replay is ${over}px too big at ${width}`);
        }
        await view.page.evaluate(axe);
        const found = await view.page.evaluate(async () => {
          const r = await (window as unknown as { axe: { run(o: object): Promise<{ violations: { id: string; nodes: { target: unknown }[] }[] }> } }).axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });
          return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => JSON.stringify(n.target)).join(" ")}`);
        });
        if (found.length) violations.push(...found.map((f) => `${p} at ${width}: ${f}`));
      }
    }
    await view.ctx.close();
  }
  assert.deepEqual(violations, []);
});

await step("no errors in the console", async () => assert.deepEqual(app.problems, []));
await app.close();
