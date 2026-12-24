import { HttpError, json, route } from "@/lib/api";
import { recorded } from "@/lib/attempts";

/** What a learner did on the bench, step by step, and who else made the same slip. */
export const GET = route({ role: "instructor" }, ({ params }) => {
  const found = recorded(params.id);
  if (!found) throw new HttpError(404, "That attempt isn't here any more.");
  return json(found);
});
