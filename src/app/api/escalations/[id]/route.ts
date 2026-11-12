import { NextResponse } from "next/server";
import { z } from "zod";
import { answerEscalation } from "@/lib/store";

const Body = z.object({ answer: z.string().min(2).max(2000), by: z.string().max(60).default("Instructor") });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write an answer first." }, { status: 400 });
  const esc = answerEscalation(id, parsed.data.answer, parsed.data.by);
  if (!esc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ escalation: esc });
}
