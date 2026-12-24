import { json, route } from "@/lib/api";
import { inbox, questionsOf } from "@/lib/store";

/** Learners get their own questions. Instructors get what is waiting for them. */
export const GET = route({}, ({ user }) => json({ questions: user.role === "instructor" ? inbox() : questionsOf(user.id) }));
