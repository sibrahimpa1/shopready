import { z } from "zod";
import { json, route } from "@/lib/api";
import { issuePermit, PERMIT_TASKS } from "@/lib/permits";

const body = z.object({
  learner: z.string().max(40),
  task: z.enum(PERMIT_TASKS.map((t) => t.id)),
  hours: z.number().positive().max(24),
  checklist: z.array(z.string().max(80)).max(10),
});

export const POST = route({ role: "instructor", body }, ({ user, body }) => json({ permit: issuePermit(body.learner, body.task, body.hours, body.checklist, user.name) }));
