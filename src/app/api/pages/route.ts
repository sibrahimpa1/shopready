import { z } from "zod";
import { lessonById } from "@/content/lessons";
import { HttpError, json, route } from "@/lib/api";
import { addPendingPages, allPages } from "@/lib/store";

export const GET = route({ role: "instructor" }, () => json({ pages: allPages() }));

const body = z.object({
  lessonId: z.string().max(10),
  title: z.string().trim().min(3).max(120),
  text: z.string().min(20).max(20_000),
});

/** New material lands as "pending"; the tutor can't use it until an instructor approves it. */
export const POST = route({ role: "instructor", body, max: 100_000, bad: "Add a title and at least a paragraph." }, ({ user, body }) => {
  if (!lessonById(body.lessonId)) throw new HttpError(400, "Pick a lesson.");
  const paragraphs = body.text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (paragraphs.length === 0) throw new HttpError(400, "Add at least a paragraph.");
  return json({ page: addPendingPages(body.lessonId, body.title, paragraphs, `Pasted by ${user.name}`, user.name) });
});
