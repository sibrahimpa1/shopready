import { NextResponse } from "next/server";
import { z } from "zod";
import { askTutor } from "@/lib/tutor";
import { approvedPages, createEscalation, logEvent } from "@/lib/store";
import { aiEnabled, aiTutorAnswer } from "@/lib/ai";

const Body = z.object({ question: z.string().min(2).max(500), learner: z.string().max(60).default("Learner") });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ask a question of 2-500 characters." }, { status: 400 });
  const { question, learner } = parsed.data;

  logEvent("ask");
  const outcome = await askTutor(question, { pages: approvedPages(), ai: aiEnabled() ? aiTutorAnswer : undefined });

  let escalationId: string | undefined;
  if (outcome.kind === "answer") logEvent("answered", outcome.citations.map((c) => c.pageId).join(","));
  if (outcome.kind === "escalate") {
    logEvent("escalated");
    escalationId = createEscalation({
      question,
      learner,
      reason: "no_approved_source",
      nearMiss: outcome.nearMiss.map((c) => c.pageId),
    }).id;
  }
  if (outcome.kind === "supervised") {
    logEvent("safety_gate", outcome.ruleId);
    escalationId = createEscalation({ question, learner, reason: "safety", nearMiss: outcome.citation ? [outcome.citation.pageId] : [] }).id;
  }
  return NextResponse.json({ ...outcome, escalationId });
}
