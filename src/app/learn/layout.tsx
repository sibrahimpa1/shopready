import { LearnerApp } from "@/components/learner";
import { ITEMS } from "@/content/items";
import { attemptsOf } from "@/lib/attempts";
import { demoSignIn } from "@/lib/auth";
import { requireRole } from "@/lib/session";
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
        items: ITEMS.filter((i) => versions[i.page]).map((i) => i.id),
      }}
    >
      {children}
    </LearnerApp>
  );
}
