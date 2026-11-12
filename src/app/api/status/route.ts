import { NextResponse } from "next/server";
import { aiEnabled, MODEL } from "@/lib/ai";

export function GET() {
  return NextResponse.json({ ai: aiEnabled(), model: aiEnabled() ? MODEL : null });
}
