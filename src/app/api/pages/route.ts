import { NextResponse } from "next/server";
import { z } from "zod";
import { lessonById } from "@/content/lessons";
import { addPendingPages, allPages } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ pages: allPages() });
}

const Body = z.object({
  lessonId: z.string(),
  title: z.string().min(3).max(120),
  text: z.string().min(20).max(20_000),
  source: z.string().max(120).default("Pasted by instructor"),
});

/** Add new material. It lands as "pending" and the tutor cannot use it until approved. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !lessonById(parsed.data.lessonId))
    return NextResponse.json({ error: "Pick a lesson and paste at least a paragraph." }, { status: 400 });
  const paragraphs = parsed.data.text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);
  const page = addPendingPages(parsed.data.lessonId, parsed.data.title, paragraphs, parsed.data.source);
  return NextResponse.json({ page });
}
