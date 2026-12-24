import { Inbox } from "@/components/inbox";
import { requireRole } from "@/lib/session";
import { approvedPages, inbox } from "@/lib/store";

export const metadata = { title: "Questions" };

export default async function Questions() {
  await requireRole("instructor");
  const pages = approvedPages();
  const items = inbox()
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open"))
    .map((q) => ({ ...q, pages: pages.filter((p) => q.near.includes(p.id)).map(({ id, title, body }) => ({ id, title, body })) }));
  return <Inbox items={items} now={Date.now()} />;
}
