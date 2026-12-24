import { HttpError, route } from "@/lib/api";
import { photoOf } from "@/lib/store";

export const GET = route({}, ({ user, params }) => {
  const photo = photoOf(params.id);
  // Same answer for "not yours" and "doesn't exist".
  if (!photo || (user.role !== "instructor" && photo.learnerId !== user.id)) throw new HttpError(404, "That photo isn't here.");
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "content-type": photo.type,
      "cache-control": "private, no-store",
      "content-security-policy": "default-src 'none'; sandbox",
      "x-content-type-options": "nosniff",
    },
  });
});
