import { json } from "@/lib/api";
import { get, tx } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Can it do its job? Takes the write lock, so a full or read-only disk shows up here. */
export function GET() {
  try {
    tx(() => get("SELECT COUNT(*) AS n FROM pages"));
    return json({ ready: true });
  } catch (e) {
    console.error("health:", e instanceof Error ? e.message : e);
    return json({ ready: false }, 503);
  }
}
