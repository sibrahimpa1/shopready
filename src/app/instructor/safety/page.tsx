import { RuleTester } from "@/components/rule-tester";
import { aiEnabled } from "@/lib/ai";
import { SAFETY_RULES } from "@/lib/safety";
import { requireRole } from "@/lib/session";
import { listEvents, userById } from "@/lib/store";

export const metadata = { title: "Rules" };

const WHAT: Record<string, string> = {
  page_approved: "approved page",
  page_rejected: "withdrew page",
  page_pending: "put back page",
  page_added: "added page",
  question_answered: "answered a question",
};

export default async function Rules() {
  await requireRole("instructor");
  const log = listEvents(60).filter((e) => WHAT[e.type]);
  return (
    <div className="grid items-start gap-2 md:gap-3 lg:grid-cols-[7fr_4fr]">
      <section className="sheet p-5 md:p-7">
        <h1 className="sign text-xl">Supervised-only</h1>
        <RuleTester />
        <ul className="mt-6 divide-y divide-line border-t border-line">
          {SAFETY_RULES.map((r) => (
            <li key={r.id} className="py-4">
              <h2 className="font-semibold">{r.label}</h2>
              <p className="mt-1">{r.guidance}</p>
              <p className="mt-1 text-sm text-mute">Stated on page {r.cite}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="grid gap-2 md:gap-3">
        <section className="sheet p-5 md:p-7">
          <h2 className="sign text-xl">Answers</h2>
          <p className="mt-2">{aiEnabled() ? "Written by the model from approved pages" : "Quoted from approved pages. Add an API key to have them written out."}</p>
        </section>
        <section className="sheet p-5 md:p-7">
          <h2 className="sign text-xl">Log</h2>
          {log.length === 0 ? (
            <p className="mt-2 text-mute">Nothing yet</p>
          ) : (
            <ol className="mt-2 divide-y divide-line">
              {log.map((e, i) => (
                <li key={i} className="py-2">
                  {userById(e.actor)?.name ?? e.actor} {WHAT[e.type]} {e.type.startsWith("page") && e.detail}
                  <span className="block text-sm text-mute">{e.at.slice(0, 16).replace("T", " ")} UTC</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
