import { json, route } from "@/lib/api";
import { undoShopCheck } from "@/lib/attempts";

export const DELETE = route({ role: "instructor" }, ({ user, params }) => {
  undoShopCheck(params.id, user.name);
  return json({ ok: true });
});
