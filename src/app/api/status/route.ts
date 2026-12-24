import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Is the process up? */
export const GET = () => json({ ok: true });
