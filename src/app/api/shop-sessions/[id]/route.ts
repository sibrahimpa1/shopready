import { HttpError, json, route } from "@/lib/api";
import { cancelSession } from "@/lib/sessions";

export const DELETE = route({ role: "instructor" }, ({ user, params }) => {
  if (!cancelSession(params.id, user.name)) throw new HttpError(404, "That session isn't on any more.");
  return json({ ok: true });
});
