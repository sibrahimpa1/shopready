import { z } from "zod";
import { SKILLS } from "@/content/skills";
import { json, route } from "@/lib/api";
import { publishSession } from "@/lib/sessions";

const who = z.string().max(40);
const body = z.object({
  heldOn: z.iso.date(),
  replaces: z.uuid().nullable(),
  moves: z.uuid().optional(),
  setup: z.object({ blocks: z.number().int().min(1).max(4), instructors: z.number().int().min(1).max(3), absent: z.array(who).max(60) }),
  plan: z.object({
    blocks: z.array(z.array(z.object({ skill: z.enum(SKILLS.map((s) => s.id)), seats: z.array(z.object({ learner: who, why: z.string().max(60) })).max(20) })).max(11)).max(4),
  }),
});

export const POST = route({ role: "instructor", body, max: 60_000, bad: "That plan can't be read." }, ({ user, body }) => json({ session: publishSession(body, user.name) }));
