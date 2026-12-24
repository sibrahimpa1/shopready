import { demoSignIn } from "@/lib/auth";
import { requireRole } from "@/lib/session";
import { inbox } from "@/lib/store";
import { Shell } from "./shell";

/** Instructor pages. Learners who land here are sent back to the sign-in sheet. */
export async function TeacherFrame({ children }: { children: React.ReactNode }) {
  const me = await requireRole("instructor");
  const open = inbox().filter((q) => q.status === "open").length;
  return (
    <Shell user={me} demo={demoSignIn()} badges={{ "/instructor": open }}>
      {children}
    </Shell>
  );
}
