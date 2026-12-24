/**
 * Supervised-only rules. These run in code BEFORE retrieval or any model call,
 * so the model can never talk a learner through live electrical work, gas or
 * hot work. The list only grows: tests/safety.test.ts pins the first version as
 * a floor and fails if a pattern disappears.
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
      /\b(live|energi[sz]ed)\s+(wiring|terminal|terminals|box|switch|cable|cables|bus|busbar|lug|lugs)\b/i,
      /\b(circuit|board|breaker|receptacle|outlet|cable)\s+(is\s+)?(still\s+)?(live|energi[sz]ed)\b/i,
      /\b(without|before|instead of)\s+(locking|lock ?out|killing|cutting)\b/i,
      /\b(skip|skipping|bypass|bypassing|ignore|ignoring)\s+(the\s+|my\s+)?(lock ?out|locks?|tag ?out|breaker|test for dead)\b/i,
      /\b(leave|leaving|keep|keeping)\s+(the\s+)?(power|breaker|circuit)\s+on\b/i,
      /\bwithout\s+(\w+\s+)?(turning|shutting|switching|flipping)\s+(\w+\s+){1,3}off\b/i,
      /\b(power|breaker|circuit)\s+(is\s+not|isn'?t|not)\s+(turned\s+|shut\s+|switched\s+)?off\b/i,
      /\bstill\s+hot\b/i,
      /\b(touch|touching|test|testing|probe|probing)\s+the\s+hot\b/i,
      /\b(wire|wiring|connect|connecting|splice|splicing|strip|stripping|change|changing|replace|replacing|do|doing)\s+(it|this|that|them)\s+hot\b/i,
    ],
    cite: "E1-1",
    guidance:
      "Working on anything live, the panel, the service entrance or the meter is supervised-only. Stop here and ask your instructor; they run the power-up test with you.",
  },
  {
    id: "gas",
    label: "Gas lines and gas appliances",
    patterns: [/\b(natural gas|propane|gas (line|lines|pipe|piping|valve|appliance|leak|meter|connection))\b/i, /\bsmell(s|ing)? gas\b/i,
      /\bgas\s+(stove|range|cooktop|oven|dryer|fireplace|furnace|heater|boiler|fitting|fittings|hose|tank|supply|hookup|shut ?off|regulator|barbecue|bbq)\b/i,
      /\b(connect|connecting|disconnect|hook|hooking|install|installing|move|moving|repair|repairing|fix|fixing|cap|capping|test|testing)\b[^.?!]{0,40}(?<!sewer )\bgas\b/i,
      /\b(propane|butane|lpg)\b/i,
      /(?<!sewer )\bgas(sy)?\s+(smell|odou?r|stink)\b/i,
      /\b(smell|smells|smelling|stink|stinks|stinking|reek|reeks)\s+(\w+\s+)?(of|like)\s+gas\b/i,
      /\brotten\s+eggs?\b/i,
    ],
    cite: "P2-1",
    guidance:
      "Beginners never connect, disconnect or test gas lines. If you smell gas, do not touch any switch, leave the bay and tell an instructor now.",
  },
  {
    id: "hot-work",
    label: "Hot work (torch, soldering, open flame)",
    patterns: [/\b(torch|torches|solder|soldering|sweat(ing)? (a |the )?(joint|pipe|fitting)|braz(e|ing)|open flame|mapp gas)\b/i,
      /\b(blow ?torch|blow ?torches|soldered|solders|desolder|unsolder|braz(ed|es)|weld|welding|welded|oxy ?acetylene|heat gun)\b/i,
      /\bsweat(ing|ed)?\s+(copper|pipes?|joints?|fittings?)\b/i,
    ],
    cite: "P2-1",
    guidance:
      "Soldering and torch work are supervised-only: an instructor must be present, an extinguisher within reach and the hot-work checklist signed.",
  },
];

export interface SafetyVerdict {
  rule: SafetyRule;
  matched: string;
}

/** "live-wire", "ｌｉｖｅ wire" and "li\u200Bve wire" all have to read as "live wire". */
export function plainText(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[-_\u2010-\u2015/.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function checkSafety(question: string): SafetyVerdict | null {
  const readings = [question, plainText(question)];
  for (const rule of SAFETY_RULES) {
    for (const p of rule.patterns) {
      for (const text of readings) {
        const m = text.match(p);
        if (m) return { rule, matched: m[0] };
      }
    }
  }
  return null;
}
