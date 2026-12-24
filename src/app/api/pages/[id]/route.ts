import { z } from "zod";
import { HttpError, json, route } from "@/lib/api";
import { setPageStatus } from "@/lib/store";

const body = z.object({ status: z.enum(["approved", "pending", "rejected"]) });

export const PATCH = route({ role: "instructor", body }, ({ user, body, params }) => {
  const page = setPageStatus(params.id, body.status, user.name);
  if (!page) throw new HttpError(404, "That page isn't here.");
  return json({ page });
});
