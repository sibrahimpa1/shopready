/**
 * Permits to do one supervised task, with an instructor there, until a set time.
 * The evidence is worked out here, never taken from the request, and nobody can
 * override it. A permit doesn't change what the tutor will talk about.
 */
import { randomUUID } from "node:crypto";
import { skillById, type SkillId } from "@/content/skills";
import { attemptsOf } from "./attempts";
import { all, get, run, tx, type Row } from "./db";
import { estimateAll } from "./mastery";
import { approvedPages, Conflict, logEvent, userById } from "./store";

export interface PermitTask {
  id: "power-up" | "solder";
  name: string;
  needs: SkillId[]; // ready now
  shop: SkillId; // passed in front of an instructor in the last 30 days
  pages: string[];
  checklist: string[];
  maxHours: number;
}

// Gas work isn't here: page P2-1 keeps it for instructors and licensed technicians.
export const PERMIT_TASKS: PermitTask[] = [
  {
    id: "power-up",
    name: "Power-up test",
    needs: ["e-lockout", "e-dead", "e-loop"],
    shop: "e-loop",
    pages: ["E1-1", "E1-3", "E2-3"],
    checklist: ["Loop checked before power", "I run the training panel", "I stay at the board"],
    maxHours: 4,
  },
  {
    id: "solder",
    name: "Solder a joint",
    needs: ["p-safe", "p-parts"],
    shop: "p-parts",
    pages: ["P2-1"],
    checklist: ["Fire extinguisher within reach", "Hot-work checklist signed", "I stay at the bench"],
    maxHours: 2,
  },
];

export interface Requirement {
  text: string;
  met: boolean;
  detail: string;
}
interface Evidence {
  requirements: Requirement[];
  pages: Record<string, number>;
}
export type PermitState = "active" | "expired" | "revoked" | "suspended";
export interface Permit {
  id: string;
  learnerId: string;
  task: PermitTask["id"];
  name: string;
  issuedBy: string;
  issuedAt: string;
  expiresAt: string;
  checklist: string[];
  evidence: Evidence;
  state: PermitState;
  why?: string;
}

const DAY = 86_400_000;
const taskById = (id: string) => PERMIT_TASKS.find((t) => t.id === id)!;

export function requirements(learnerId: string, task: PermitTask, now = Date.now()): Requirement[] {
  const attempts = attemptsOf(learnerId);
  const est = estimateAll(attempts, now);
  const pass = attempts.filter((a) => a.kind === "shop" && a.skill === task.shop && a.counts).at(-1);
  const fresh = !!pass?.correct && now - Date.parse(pass.at) < 30 * DAY;
  return [
    ...task.needs.map((s) => ({
      text: skillById(s)!.name,
      met: est[s].state === "ready",
      detail: est[s].state === "ready" ? `Ready until ${est[s].dueAt!.slice(0, 10)}` : est[s].state === "due" ? "Due again" : "Not ready",
    })),
    {
      text: `${skillById(task.shop)!.name}, seen in the shop`,
      met: fresh,
      detail: fresh ? `${pass!.by}, ${pass!.at.slice(0, 10)}` : pass?.correct ? "More than 30 days ago" : pass ? "Didn't pass last time" : "Not checked yet",
    },
  ];
}

export function issuePermit(learnerId: string, taskId: PermitTask["id"], hours: number, ticked: string[], by: string, now = Date.now()): Permit {
  return tx(() => {
    const task = taskById(taskId);
    const learner = userById(learnerId);
    if (learner?.role !== "learner") throw new Conflict("That learner isn't on the list.");
    const reqs = requirements(learnerId, task, now);
    const missing = reqs.filter((r) => !r.met);
    if (missing.length) throw new Conflict(`Not yet: ${missing.map((r) => r.text.toLowerCase()).join("; ")}.`);
    if (task.checklist.some((c) => !ticked.includes(c))) throw new Conflict("Every line of the checklist has to be ticked.");
    if (!(hours > 0 && hours <= task.maxHours)) throw new Conflict(`${task.maxHours} hours at most.`);
    const live = approvedPages();
    const pages = Object.fromEntries(task.pages.map((id) => [id, live.find((p) => p.id === id)?.version ?? 0]));
    if (Object.values(pages).includes(0)) throw new Conflict("A page this rests on isn't approved.");
    if (permitsOf(learnerId, now).some((p) => p.task === taskId && p.state === "active")) throw new Conflict("There is already an active permit for this.");
    const id = randomUUID();
    run(
      "INSERT INTO permits (id, learner_id, task, issued_by, issued_at, expires_at, checklist, evidence) VALUES (?,?,?,?,?,?,?,?)",
      id, learnerId, taskId, by, new Date(now).toISOString(), new Date(now + hours * 3_600_000).toISOString(),
      JSON.stringify(task.checklist), JSON.stringify({ requirements: reqs, pages } satisfies Evidence),
    );
    logEvent(by, "permit_issued", `${task.name}, ${learner.name}`);
    return permitsOf(learnerId, now).find((p) => p.id === id)!;
  });
}

export function revokePermit(id: string, by: string): boolean {
  return tx(() => {
    const p = get("SELECT p.*, u.name FROM permits p JOIN users u ON u.id = p.learner_id WHERE p.id = ?", id);
    if (!p) return false;
    if (p.revoked_at) return true;
    run("UPDATE permits SET revoked_at = ?, revoked_by = ? WHERE id = ?", new Date().toISOString(), by, id);
    logEvent(by, "permit_revoked", `${taskById(p.task as string).name}, ${p.name}`);
    return true;
  });
}

/** Whether it still holds is worked out on every read, so nothing has to run on time for a permit to end. */
function toPermit(r: Row, now: number, live: Map<string, number>): Permit {
  const task = taskById(r.task as string);
  const evidence = JSON.parse(r.evidence as string) as Evidence;
  let state: PermitState = "active";
  let why: string | undefined;
  if (r.revoked_at) (state = "revoked"), (why = `Ended by ${r.revoked_by}`);
  else if (now >= Date.parse(r.expires_at as string)) state = "expired";
  else {
    const changed = Object.entries(evidence.pages).find(([id, v]) => live.get(id) !== v);
    // Both facts stay true once they happen, so a suspended permit never comes back by itself.
    const miss = get(
      `SELECT detail, skill FROM attempts WHERE learner_id = ? AND correct = 0 AND received_at > ?
       AND skill IN (${task.needs.map(() => "?").join(",")}) LIMIT 1`,
      r.learner_id as string, r.issued_at as string, ...task.needs,
    );
    // The shop pass it was issued on, unless someone took it back.
    const seen = get("SELECT 1 FROM attempts WHERE learner_id = ? AND kind = 'shop' AND skill = ? AND correct = 1 AND state <> 'void' AND at <= ? LIMIT 1", r.learner_id as string, task.shop, r.issued_at as string);
    if (!seen) (state = "suspended"), (why = "The shop check was taken back");
    else if (changed) (state = "suspended"), (why = `Page ${changed[0]} changed`);
    else if (miss) (state = "suspended"), (why = `Missed since: ${skillById(miss.skill as string)!.name.toLowerCase()}`);
  }
  return {
    id: r.id as string,
    learnerId: r.learner_id as string,
    task: task.id,
    name: task.name,
    issuedBy: r.issued_by as string,
    issuedAt: r.issued_at as string,
    expiresAt: r.expires_at as string,
    checklist: JSON.parse(r.checklist as string),
    evidence,
    state,
    why,
  };
}

const versions = () => new Map(approvedPages().map((p) => [p.id, p.version!]));
export const permitsOf = (learnerId: string, now = Date.now()) => {
  const live = versions();
  return all("SELECT * FROM permits WHERE learner_id = ? ORDER BY issued_at DESC LIMIT 20", learnerId).map((r) => toPermit(r, now, live));
};
export const activePermits = (now = Date.now()) => {
  const live = versions();
  return all("SELECT * FROM permits WHERE revoked_at IS NULL AND expires_at > ? ORDER BY expires_at", new Date(now).toISOString())
    .map((r) => toPermit(r, now, live))
    .filter((p) => p.state === "active");
};
