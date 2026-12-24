import { z } from "zod";
import { HttpError, json, route } from "@/lib/api";
import { toParagraphs } from "@/lib/paragraphs";
import { impactOf, propose } from "@/lib/revisions";

/** What would change if the draft were approved. */
export const GET = route({ role: "instructor" }, async ({ params }) => {
  const impact = await impactOf(params.id);
  if (!impact) throw new HttpError(404, "There is no draft of this page.");
  return json({ impact });
});

const body = z.object({
  base: z.number().int().min(1),
  draft: z.number().int().min(1).nullable(),
  title: z.string().trim().min(3).max(120),
  text: z.string().min(20).max(20_000),
});

export const POST = route({ role: "instructor", body, max: 100_000, bad: "A page needs a title and at least a paragraph." }, ({ user, body, params }) => {
  const paragraphs = toParagraphs(body.text);
  if (paragraphs.length === 0) throw new HttpError(400, "Add at least a paragraph.");
  return json({ draft: propose(params.id, { base: body.base, draft: body.draft, title: body.title, body: paragraphs }, user.name) });
});
