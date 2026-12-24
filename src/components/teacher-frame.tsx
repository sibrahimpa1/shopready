import { demoSignIn } from "@/lib/auth";
import { requireRole } from "@/lib/session";
import { allPages, draftedPages, inbox } from "@/lib/store";
import { Shell } from "./shell";

/** Instructor pages. Learners who land here are sent back to the sign-in sheet. */
export async function TeacherFrame({ children }: { children: React.ReactNode }) {
  const me = await requireRole("instructor");
  const open = inbox().filter((q) => q.status === "open").length;
  const review = allPages().filter((p) => p.status === "pending").length + draftedPages().length;
  return (
    <Shell user={me} demo={demoSignIn()} badges={{ "/instructor/questions": open, "/instructor/materials": review }}>
      {children}
    </Shell>
  );
}
