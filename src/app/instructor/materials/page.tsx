import { Sources } from "@/components/sources";
import { lessons } from "@/content/lessons";
import { requireRole } from "@/lib/session";
import { allPages } from "@/lib/store";

export const metadata = { title: "Sources" };

export default async function Materials() {
  await requireRole("instructor");
  return <Sources pages={allPages()} lessons={lessons} />;
}
