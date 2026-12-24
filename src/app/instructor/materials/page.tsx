import { Sources } from "@/components/sources";
import { lessons } from "@/content/lessons";
import { impactOf, statesSafetyRule, type Impact } from "@/lib/revisions";
import { requireRole } from "@/lib/session";
import { allPages, draftedPages } from "@/lib/store";

export const metadata = { title: "Sources" };

export default async function Materials() {
  const me = await requireRole("instructor");
  const pages = allPages();
  const impacts: Record<string, Impact> = {};
  for (const id of draftedPages()) impacts[id] = (await impactOf(id))!;
  return <Sources pages={pages} lessons={lessons} impacts={impacts} strict={pages.map((p) => p.id).filter(statesSafetyRule)} me={me.name} />;
}
