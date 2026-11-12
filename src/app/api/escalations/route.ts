import { NextResponse } from "next/server";
import { listEscalations } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ escalations: listEscalations() });
}
