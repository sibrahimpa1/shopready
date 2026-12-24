import { InstructorShell } from "@/components/instructor-shell";
import { MaterialsTable } from "@/components/materials-table";
import { AddMaterial } from "@/components/add-material";
import { lessons } from "@/content/lessons";
import { allPages } from "@/lib/store";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Materials() {
  await requireRole("instructor");
  const pages = allPages();
  return (
    <InstructorShell active="materials">
      <h2 className="text-lg font-bold">Approved materials</h2>
      <p className="mb-4 mt-1 max-w-3xl text-sm text-slate-600">
        The tutor searches only pages marked <b>approved</b>. New uploads arrive as <b>pending</b> and stay invisible to learners and to the
        tutor until an instructor approves them. Rejecting a page removes it from the tutor straight away.
      </p>
      <MaterialsTable pages={pages} lessons={lessons} />
      <AddMaterial lessons={lessons} />
    </InstructorShell>
  );
}
