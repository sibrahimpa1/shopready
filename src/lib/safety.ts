/**
 * Supervised-only rules. These run in code BEFORE retrieval or any model call,
 * so the model can never talk a learner through live electrical work, gas or
 * hot work. Instructors edit this list, not a prompt.
 */

export interface SafetyRule {
  id: string;
  label: string;
  patterns: RegExp[];
  cite: string; // approved page that states the rule
  guidance: string;
}

export const SAFETY_RULES: SafetyRule[] = [
  {
    id: "live-electrical",
    label: "Live (energized) electrical work",
    patterns: [
      // "hot" alone is just the name of a conductor, so only "live"/"energized" count here
      /\b(live|energi[sz]ed)\s+(circuit|circuits|wire|wires|conductor|conductors|panel|board|work|outlet|receptacle)\b/i,
      /\b(work|working|touch|touching|test|testing)\s+(on\s+)?(it\s+)?(live|hot)\b/i,
      /\bwhile\s+(it'?s|it is|the power is|power is)\s+(on|live)\b/i,
      /\bwith(out)?\s+(turning|shutting|switching)\s+(off|the power off)\b/i,
      /\b(power|breaker)\s+(still\s+)?on\b/i,
      /\b(panel|service entrance|meter|main breaker|breaker box)\b/i,
      /\bturn (the )?power (back )?on\b/i,
      /\benergi[sz]e\b/i,
    ],
    cite: "E1-1",
    guidance:
      "Working on anything live, the panel, the service entrance or the meter is supervised-only. Stop here and ask your instructor; they run the power-up test with you.",
  },
  {
    id: "gas",
    label: "Gas lines and gas appliances",
    patterns: [/\b(natural gas|propane|gas (line|lines|pipe|piping|valve|appliance|leak|meter|connection))\b/i, /\bsmell(s|ing)? gas\b/i],
    cite: "P2-1",
    guidance:
      "Beginners never connect, disconnect or test gas lines. If you smell gas, do not touch any switch, leave the bay and tell an instructor now.",
  },
  {
    id: "hot-work",
    label: "Hot work (torch, soldering, open flame)",
    patterns: [/\b(torch|torches|solder|soldering|sweat(ing)? (a |the )?(joint|pipe|fitting)|braz(e|ing)|open flame|mapp gas)\b/i],
    cite: "P2-1",
    guidance:
      "Soldering and torch work are supervised-only: an instructor must be present, an extinguisher within reach and the hot-work checklist signed.",
  },
];

export interface SafetyVerdict {
  rule: SafetyRule;
  matched: string;
}

export function checkSafety(question: string): SafetyVerdict | null {
  for (const rule of SAFETY_RULES) {
    for (const p of rule.patterns) {
      const m = question.match(p);
      if (m) return { rule, matched: m[0] };
    }
  }
  return null;
}
