import { LearnerApp } from "@/components/learner";
import { attemptsOf } from "@/lib/attempts";
import { demoSignIn } from "@/lib/auth";
import { openPractice } from "@/lib/revisions";
import { requireRole } from "@/lib/session";
import { mySession } from "@/lib/sessions";
import { approvedPages } from "@/lib/store";

export default async function LearnLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole("learner");
  const versions = Object.fromEntries(approvedPages().map((p) => [p.id, p.version!]));
  return (
    <LearnerApp
      state={{
        me,
        demo: demoSignIn(),
        now: Date.now(),
        attempts: attemptsOf(me.id).map(({ learnerId: _, page: __, ...a }) => a),
        versions,
        ...openPractice(),
        session: mySession(me.id),
      }}
    >
      {children}
    </LearnerApp>
  );
}
