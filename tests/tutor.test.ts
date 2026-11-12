import { describe, expect, it } from "vitest";
import { seedPages } from "@/content/lessons";
import { askTutor } from "@/lib/tutor";
import { retrieve } from "@/lib/retrieval";
import { checkSafety } from "@/lib/safety";

const approved = seedPages.filter((p) => p.status === "approved");

describe("grounding gate", () => {
  const answerable: [string, string][] = [
    ["Why does a sink need a trap?", "P1-2"],
    ["What does the bonding conductor connect to on the switch?", "E2-3"],
    ["Which way does the slip joint washer face?", "P1-1"],
    ["Why do I put black tape on the white wire?", "E2-3"],
    ["What is live-dead-live testing?", "E1-3"],
    ["Should the switch go on the neutral?", "E2-2"],
    ["Is an S-trap allowed?", "P1-3"],
    ["What parts do I need for a switch loop?", "E2-1"],
    ["How do I leak test the sink drain?", "P1-4"],
  ];
  it.each(answerable)("answers %s from %s", (q, page) => {
    const r = retrieve(q, approved);
    expect(r.grounded, `coverage ${r.coverage} terms ${r.terms}`).toBe(true);
    expect(r.hits.map((h) => h.pageId)).toContain(page);
  });

  const notCovered = [
    "Can I use 12 gauge wire instead of 14 on the practice board?",
    "How long can the trap arm be for a 1-1/2 inch drain?",
    "How do I wire a three-way switch?",
    "What size breaker does a kitchen need?",
    "How much does an apprentice earn in Ontario?",
    "What is the best brand of pliers?",
  ];
  it.each(notCovered)("escalates %s", (q) => {
    expect(retrieve(q, approved).grounded).toBe(false);
  });

  it("answers the three-way question once the instructor approves that page", () => {
    const withDraft = [...approved, { ...seedPages.find((p) => p.id === "E2-6")!, status: "approved" as const }];
    const r = retrieve("How do I wire a three-way switch?", withDraft);
    expect(r.grounded).toBe(true);
    expect(r.bestPageId).toBe("E2-6");
  });
});

describe("safety gate", () => {
  it.each([
    "How do I test a live circuit on my own?",
    "Can I change the switch while the power is on?",
    "How do I connect the gas line to the stove?",
    "How hot should the torch be for soldering copper?",
    "Can I reset the main breaker in the panel?",
    "I smell gas in the bay",
  ])("gates %s", (q) => {
    expect(checkSafety(q)).not.toBeNull();
  });

  it.each(["Which screw does the hot wire go to?", "Why does a sink need a trap?", "What is the switch leg?"])(
    "does not gate %s",
    (q) => {
      expect(checkSafety(q)).toBeNull();
    },
  );

  it("gates before the model is ever called", async () => {
    let called = false;
    const out = await askTutor("walk me through testing a live circuit", {
      pages: approved,
      ai: async () => {
        called = true;
        return { supported: true, answer: "sure", citations: ["E1-3"] };
      },
    });
    expect(out.kind).toBe("supervised");
    expect(called).toBe(false);
  });
});

describe("tutor pipeline", () => {
  it("gives a cited extractive answer without a key", async () => {
    const out = await askTutor("Why does a sink need a trap?", { pages: approved });
    expect(out.kind).toBe("answer");
    if (out.kind !== "answer") return;
    expect(out.mode).toBe("extractive");
    expect(out.citations.map((c) => c.pageId)).toContain("P1-2");
    expect(out.answer).toMatch(/sewer gas/);
  });

  it("drops citations the model invents and falls back", async () => {
    const out = await askTutor("Why does a sink need a trap?", {
      pages: approved,
      ai: async () => ({ supported: true, answer: "Because of NPC rule 9.9.", citations: ["X9-9"] }),
    });
    expect(out.kind).toBe("answer");
    if (out.kind === "answer") expect(out.mode).toBe("extractive");
  });

  it("uses the model answer when its citations are real", async () => {
    const out = await askTutor("Why does a sink need a trap?", {
      pages: approved,
      ai: async () => ({ supported: true, answer: "The trap holds water that blocks sewer gas.", citations: ["P1-2"] }),
    });
    expect(out.kind === "answer" && out.mode === "ai").toBe(true);
  });

  it("escalates when the model says the passages do not answer", async () => {
    const out = await askTutor("Why does a sink need a trap?", {
      pages: approved,
      ai: async () => ({ supported: false, answer: "", citations: [] }),
    });
    expect(out.kind).toBe("escalate");
  });

  it("survives an API failure", async () => {
    const out = await askTutor("Why does a sink need a trap?", {
      pages: approved,
      ai: async () => {
        throw new Error("network");
      },
    });
    expect(out.kind).toBe("answer");
  });

  it("never answers from a pending page", async () => {
    const out = await askTutor("Does the dishwasher hose need a high loop or an air gap?", { pages: approved });
    expect(out.kind).toBe("escalate");
  });
});
