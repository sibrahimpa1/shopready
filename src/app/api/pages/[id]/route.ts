import { NextResponse } from "next/server";
import { z } from "zod";
import { setPageStatus } from "@/lib/store";

const Body = z.object({ status: z.enum(["approved", "pending", "rejected"]), reviewer: z.string().max(60).default("Instructor") });

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad status" }, { status: 400 });
  const page = setPageStatus(id, parsed.data.status, parsed.data.reviewer);
  if (!page) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ page });
}
