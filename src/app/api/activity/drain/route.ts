import { z } from "zod";
import { checkDrain } from "@/lib/activities";
import { json, route } from "@/lib/api";
import { logEvent } from "@/lib/store";

const body = z.object({ parts: z.array(z.string().max(20)).max(12) });

export const POST = route({ role: "learner", body }, ({ user, body }) => {
  const result = checkDrain(body.parts);
  logEvent(user.name, "practice", `sink-drain ${result.pass ? "pass" : "fail"}`);
  return json(result);
});
