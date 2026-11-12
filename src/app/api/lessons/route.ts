import { NextResponse } from "next/server";
import { lessons } from "@/content/lessons";
import { approvedPages } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ lessons, pages: approvedPages() });
}
