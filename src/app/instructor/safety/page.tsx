import { BookOpen, History, PenLine, ShieldAlert } from "lucide-react";
import { CardHead, PageHead } from "@/components/ui";
import { RuleTester } from "@/components/rule-tester";
import { aiEnabled } from "@/lib/ai";
import { SAFETY_RULES } from "@/lib/safety";
import { demoSignIn } from "@/lib/auth";
import { ResetDemo } from "@/components/reset-demo";
import { requireRole } from "@/lib/session";
import { listEvents, userById } from "@/lib/store";

export const metadata = { title: "Rules" };

const WHAT: Record<string, string> = {
  page_approved: "approved page",
  page_rejected: "withdrew page",
  page_pending: "put back page",
  page_added: "added page",
  question_answered: "answered a question",
  page_revised: "drafted a change to page",
  draft_discarded: "discarded the draft of page",
  shop_passed: "passed in the shop:",
  shop_missed: "noted not yet:",
  shop_undone: "took back a check:",
  permit_issued: "issued a permit:",
  permit_revoked: "ended a permit:",
  session_published: "published the session on",
  session_cancelled: "cancelled the session on",
};

export default async function Rules() {
  await requireRole("instructor");
  const log = listEvents(60).filter((e) => WHAT[e.type]);
  return (
    <>
      <PageHead title="Rules" note="Always stopped, whatever the wording" />
      <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-4 md:gap-5">
          <RuleTester />
          <ul className="grid gap-4 sm:grid-cols-2 md:gap-5 xl:grid-cols-3">
            {SAFETY_RULES.map((r) => (
              <li key={r.id} className="card pad flex flex-col">
                <span className="tile !bg-bad-soft !text-bad">
                  <ShieldAlert size={19} aria-hidden="true" />
                </span>
                <h2 className="mt-3.5 text-md">{r.label}</h2>
                <p className="mb-4 mt-1 text-mute">{r.guidance}</p>
                <p className="mt-auto">
                  <span className="badge">
                    <BookOpen size={13} aria-hidden="true" /> Page {r.cite}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-4 md:gap-5">
          <section className="card pad">
            <CardHead icon={<PenLine size={13} />} title="Answers">
              <span className={`badge ${aiEnabled() ? "good" : ""}`}>{aiEnabled() ? "Model" : "Quotes"}</span>
            </CardHead>
            <p className="mt-3 text-mute">{aiEnabled() ? "Written by the model from approved pages" : "Quoted from approved pages. Add an API key to have them written out."}</p>
          </section>
          <section className="card pad">
            <CardHead icon={<History size={13} />} title="Log" />
            {log.length === 0 ? (
              <p className="py-6 text-center text-mute">Nothing yet</p>
            ) : (
              <ol className="mt-4 max-h-[440px] overflow-y-auto" tabIndex={0} aria-label="Log">
                {log.map((e, i) => (
                  <li key={i} className="relative pb-4 pl-6 last:pb-0">
                    <span className="absolute left-[5px] top-[9px] h-full w-px bg-line" aria-hidden="true" />
                    <span className="absolute left-0 top-[5px] h-[11px] w-[11px] rounded-full border-[3px] border-white bg-accent shadow-[0_0_0_1px_#f0c4a4]" aria-hidden="true" />
                    <span className="font-semibold">{userById(e.actor)?.name ?? e.actor}</span> {WHAT[e.type]} {e.type !== "question_answered" && e.detail}
                    <span className="block text-sm text-mute">{e.at.slice(0, 16).replace("T", " ")} UTC</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {demoSignIn() && <ResetDemo />}
        </div>
      </div>
    </>
  );
}
