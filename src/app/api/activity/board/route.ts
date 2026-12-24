import { z } from "zod";
import { checkBoard, WIRE_LABELS } from "@/lib/activities";
import { json, route } from "@/lib/api";
import { logEvent } from "@/lib/store";

const body = z.object({ labels: z.record(z.string().max(4), z.enum(WIRE_LABELS).nullable()) });

export const POST = route({ role: "learner", body }, ({ user, body }) => {
  const result = checkBoard(body.labels);
  logEvent(user.name, "practice", `switch-loop ${result.score}/${result.total}`);
  return json(result);
});
