import { z } from "zod";
import { HttpError, json, route } from "@/lib/api";
import { answerQuestion } from "@/lib/store";

const body = z.object({ answer: z.string().trim().min(2).max(2000) });

export const POST = route({ role: "instructor", body, bad: "Write an answer first." }, ({ user, body, params }) => {
  const question = answerQuestion(params.id, body.answer, user.name);
  if (!question) throw new HttpError(404, "That question isn't here.");
  return json({ question });
});
