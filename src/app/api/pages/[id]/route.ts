import { z } from "zod";
import { HttpError, json, route } from "@/lib/api";
import { reopen, withdraw } from "@/lib/revisions";
import { pageById, setPageStatus } from "@/lib/store";

const body = z.object({ status: z.enum(["approved", "pending", "rejected"]) });

export const PATCH = route({ role: "instructor", body }, async ({ user, body, params }) => {
  const before = pageById(params.id);
  if (!before) throw new HttpError(404, "That page isn't here.");
  if (before.status === "approved" && body.status !== "approved") {
    const settled = await withdraw(params.id, before.version!, user.name);
    if (body.status === "pending") setPageStatus(params.id, "pending", user.name);
    return json({ page: pageById(params.id), settled });
  }
  const page = setPageStatus(params.id, body.status, user.name);
  if (body.status === "approved") await reopen(params.id);
  return json({ page });
});
