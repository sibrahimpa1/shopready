import { NextResponse } from "next/server";
import { z } from "zod";
import { checkDrain } from "@/lib/activities";
import { logEvent } from "@/lib/store";

const Body = z.object({ parts: z.array(z.string()).max(12) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad parts" }, { status: 400 });
  const result = checkDrain(parsed.data.parts);
  logEvent("activity", `sink-drain ${result.pass ? "pass" : "fail"}`);
  return NextResponse.json(result);
}
