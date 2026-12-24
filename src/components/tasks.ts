import type { SkillId } from "@/content/skills";

/** The hands-on tasks and which skill each one practises. */
export const TASKS = [
  { href: "/learn/practice/switch-loop", name: "Label a switch loop", skill: "e-names" },
  { href: "/learn/practice/wire-loop", name: "Wire a switch loop", skill: "e-loop" },
  { href: "/learn/practice/loop-faults", name: "Find the wiring fault", skill: "e-fault" },
  { href: "/learn/practice/sink-drain", name: "Build a sink drain", skill: "p-drain" },
  { href: "/learn/practice/drain-faults", name: "Find the drain fault", skill: "p-fault" },
] as const satisfies { href: string; name: string; skill: SkillId }[];

const HANDS_ON: Partial<Record<SkillId, string>> = {
  "e-loop": "/learn/practice/wire-loop",
  "e-fault": "/learn/practice/loop-faults",
  "p-drain": "/learn/practice/sink-drain",
  "p-fault": "/learn/practice/drain-faults",
};
export const startOf = (skill: SkillId) => HANDS_ON[skill] ?? `/learn/practice/questions?skill=${skill}`;
