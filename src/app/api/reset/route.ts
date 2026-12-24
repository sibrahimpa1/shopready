import { HttpError, json, route } from "@/lib/api";
import { demoSignIn } from "@/lib/auth";
import { resetDemo } from "@/lib/db";

/** Put the demo data back. Refused as soon as the app is set up for real people. */
export const POST = route({ role: "instructor", perMinute: 4 }, () => {
  if (!demoSignIn()) throw new HttpError(403, "This only works on the demo.");
  resetDemo();
  return json({ ok: true });
});
