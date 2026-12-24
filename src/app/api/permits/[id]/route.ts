import { HttpError, json, route } from "@/lib/api";
import { revokePermit } from "@/lib/permits";

export const DELETE = route({ role: "instructor" }, ({ user, params }) => {
  if (!revokePermit(params.id, user.name)) throw new HttpError(404, "That permit isn't here.");
  return json({ ok: true });
});
