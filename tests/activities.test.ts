import { describe, expect, it } from "vitest";
import { BOARD, checkBoard, checkDrain, normaliseLabel } from "@/lib/activities";
import { seedPages } from "@/content/lessons";

describe("switch loop board", () => {
  it("passes a fully correct board", () => {
    const labels = Object.fromEntries(BOARD.map((w) => [w.id, w.key]));
    expect(checkBoard(labels).score).toBe(BOARD.length);
  });

  it("explains the classic mistake: taped white called neutral", () => {
    const labels = Object.fromEntries(BOARD.map((w) => [w.id, w.key]));
    labels.L3 = "neutral";
    const r = checkBoard(labels).results.find((x) => x.wireId === "L3")!;
    expect(r.correct).toBe(false);
    expect(r.feedback).toMatch(/re-identified/);
    expect(r.cite).toBe("E2-3");
  });

  it("every citation points at an approved page", () => {
    const approved = new Set(seedPages.filter((p) => p.status === "approved").map((p) => p.id));
    for (const w of BOARD) expect(approved.has(w.cite)).toBe(true);
  });

  it.each([
    ["SW leg", "switch leg"],
    ["ground", "bond"],
    ["N", "neutral"],
    ["hot", "line"],
    ["re-id line", "re-identified line"],
    ["???", null],
  ])("reads handwritten label %s", (raw, label) => {
    expect(normaliseLabel(raw)).toBe(label);
  });
});

describe("sink drain", () => {
  it("passes the right assembly", () => {
    expect(checkDrain(["tailpiece", "p-trap", "trap-arm", "san-tee"])).toEqual({ pass: true, issues: [] });
  });

  it("flags the missing trap as critical", () => {
    const r = checkDrain(["tailpiece", "trap-arm", "san-tee"]);
    expect(r.pass).toBe(false);
    expect(r.issues[0]).toMatchObject({ severity: "critical", cite: "P1-2" });
  });

  it("flags S-trap, flex drain and an unvented elbow", () => {
    const msgs = checkDrain(["tailpiece", "flex", "s-trap", "elbow"]).issues.map((i) => i.message).join(" ");
    expect(msgs).toMatch(/flex/i);
    expect(msgs).toMatch(/S-trap/);
    expect(msgs).toMatch(/vent/);
  });

  it("flags double trapping", () => {
    expect(checkDrain(["tailpiece", "p-trap", "p-trap", "trap-arm", "san-tee"]).issues.some((i) => /air lock/.test(i.message))).toBe(true);
  });
});
