import { NextResponse } from "next/server";
import { z } from "zod";
import { checkBoard, WIRE_LABELS } from "@/lib/activities";
import { logEvent } from "@/lib/store";

const Body = z.object({ labels: z.record(z.string(), z.enum(WIRE_LABELS).nullable()) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad labels" }, { status: 400 });
  const result = checkBoard(parsed.data.labels);
  logEvent("activity", `switch-loop ${result.score}/${result.total}`);
  return NextResponse.json(result);
}
