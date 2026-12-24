import type { SkillId } from "@/content/skills";

/** The hands-on tasks and which skill each one practises. */
export const TASKS = [
  { href: "/learn/practice/switch-loop", kind: "label", name: "Label a switch loop", skill: "e-names" },
  { href: "/learn/practice/wire-loop", kind: "loop", name: "Wire a switch loop", skill: "e-loop" },
  { href: "/learn/practice/loop-faults", kind: "loop-fault", name: "Find the wiring fault", skill: "e-fault" },
  { href: "/learn/practice/sink-drain", kind: "drain", name: "Build a sink drain", skill: "p-drain" },
  { href: "/learn/practice/drain-faults", kind: "drain-fault", name: "Find the drain fault", skill: "p-fault" },
] as const satisfies { href: string; kind: string; name: string; skill: SkillId }[];

/** Hands-on skills start at the bench, unless the task is closed after a page change. */
export const startOf = (skill: SkillId, open: string[]) =>
  TASKS.find((t) => t.skill === skill && t.kind !== "label" && open.includes(t.kind))?.href ?? `/learn/practice/questions?skill=${skill}`;
