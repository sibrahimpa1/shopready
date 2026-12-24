import { z } from "zod";
import { json, route } from "@/lib/api";
import { ask } from "@/lib/ask";

const body = z.object({ question: z.string().trim().min(2).max(500), id: z.uuid() });

export const POST = route({ role: "learner", body, perMinute: 20, bad: "Ask a question of 2 to 500 characters." }, async ({ user, body }) =>
  json({ question: await ask(user, body.id, body.question) }),
);
