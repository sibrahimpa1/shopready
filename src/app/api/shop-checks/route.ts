import { z } from "zod";
import { SKILLS } from "@/content/skills";
import { json, route } from "@/lib/api";
import { shopCheck } from "@/lib/attempts";

const body = z.object({
  id: z.uuid(),
  learner: z.string().max(40),
  skill: z.enum(SKILLS.map((s) => s.id)),
  passed: z.boolean(),
  seen: z.string().trim().min(3).max(300),
});

export const POST = route({ role: "instructor", body, bad: "Write down what you saw." }, ({ user, body }) => {
  shopCheck(body.id, body.learner, body.skill, body.passed, body.seen, user.name);
  return json({ ok: true });
});
