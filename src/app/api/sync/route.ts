import { z } from "zod";
import { json, route } from "@/lib/api";
import { saveAttempt, SyncOp, type SyncResult } from "@/lib/attempts";

// Ops are validated one by one, so a single broken one is reported instead of blocking the phone's queue.
const body = z.object({ ops: z.array(z.unknown()).min(1).max(50) });

export const POST = route({ role: "learner", body, max: 400_000, perMinute: 60 }, ({ user, body }) => {
  const results = body.ops.map((raw): SyncResult => {
    const op = SyncOp.safeParse(raw);
    if (op.success) return saveAttempt(user.id, op.data);
    const id = (raw as { id?: unknown } | null)?.id;
    return { id: typeof id === "string" ? id.slice(0, 64) : "", status: "refused", note: "This phone's app is out of date. Reload it." };
  });
  return json({ results });
});
