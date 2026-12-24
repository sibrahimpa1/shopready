import { z } from "zod";
import { json, route } from "@/lib/api";
import { approveDraft, discardDraft } from "@/lib/revisions";

const body = z.discriminatedUnion("approve", [
  z.object({ approve: z.literal(true), version: z.number().int(), keep: z.array(z.string().max(40)).max(100) }),
  z.object({ approve: z.literal(false), version: z.number().int() }),
]);

export const POST = route({ role: "instructor", body }, async ({ user, body, params }) => {
  if (!body.approve) return discardDraft(params.id, body.version, user.name), json({ ok: true });
  return json({ settled: await approveDraft(params.id, body, user.name) });
});
