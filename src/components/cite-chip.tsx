import Link from "next/link";
import { BookOpen } from "lucide-react";

/** A citation to an approved page. Links to the page inside its lesson. */
export function CiteChip({ pageId, title }: { pageId: string; title?: string }) {
  const lesson = pageId.split("-")[0];
  return (
    <Link
      href={`/learn/lesson/${lesson}#${pageId}`}
      className="inline-flex items-center gap-1 rounded-md border border-brand-300 bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-100"
    >
      <BookOpen className="h-3 w-3" />
      {pageId.replace("-", " · p.")}
      {title && <span className="font-normal text-brand-700/80">{title}</span>}
    </Link>
  );
}
