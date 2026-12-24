/**
 * Sample course material for the demo: two beginner modules (electrical, plumbing)
 * plus shop-safety pages. Written for this demo as stand-in content; a real
 * deployment loads the academy's own instructor-approved pages instead.
 *
 * A page only reaches the tutor when its status is "approved".
 */

export type Trade = "electrical" | "plumbing";
export type PageStatus = "approved" | "pending" | "rejected" | "superseded";

export interface LessonPage {
  id: string; // e.g. "E2-3"
  lessonId: string;
  page: number;
  version?: number; // set by the store; seed pages are version 1
  title: string;
  body: string[]; // paragraphs; each paragraph is a retrievable passage
  status: PageStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  source?: string; // where the page came from (handout, slide deck…)
}

export interface Lesson {
  id: string;
  trade: Trade;
  code: string;
  title: string;
  summary: string;
  minutes: number;
}

export const lessons: Lesson[] = [
  {
    id: "E1",
    trade: "electrical",
    code: "E1",
    title: "Electrical shop safety",
    summary: "Lockout, testing for dead, and what stays supervised-only.",
    minutes: 15,
  },
  {
    id: "E2",
    trade: "electrical",
    code: "E2",
    title: "Single-pole switch loop",
    summary: "Parts, conductor colours and wiring a switch loop on the practice board.",
    minutes: 25,
  },
  {
    id: "E3",
    trade: "electrical",
    code: "E3",
    title: "Finding a wiring fault",
    summary: "Continuity testing on a locked-out board, and narrowing a fault down.",
    minutes: 20,
  },
  {
    id: "P1",
    trade: "plumbing",
    code: "P1",
    title: "Sink drain and trap",
    summary: "Drain parts, why every fixture needs a trap and vent, and assembling a sink drain.",
    minutes: 25,
  },
  {
    id: "P2",
    trade: "plumbing",
    code: "P2",
    title: "Plumbing shop safety",
    summary: "Hot work, gas and the rules for the plumbing bays.",
    minutes: 10,
  },
  {
    id: "P3",
    trade: "plumbing",
    code: "P3",
    title: "Finding a drain fault",
    summary: "Reading smells, slow drains and leaks, and checking one thing at a time.",
    minutes: 15,
  },
];

const R = { reviewedBy: "J. Alvarez (instructor)", reviewedAt: "2026-11-02", source: "Sample handout" } as const;

export const seedPages: LessonPage[] = [
  // ---------- E1 Electrical shop safety ----------
  {
    id: "E1-1",
    lessonId: "E1",
    page: 1,
    title: "Supervised-only work",
    status: "approved",
    ...R,
    body: [
      "Beginners never work on energized (live) circuits. Any task that involves a live conductor, the panel, the service entrance or the meter is supervised-only: an instructor must be present and must sign off before you start.",
      "All practice-board work in the beginner shop is done de-energized. The practice boards are fed from a lockable training panel that only instructors operate.",
      "If you are unsure whether a circuit is live, stop and ask an instructor. Do not guess and do not test it on your own.",
    ],
  },
  {
    id: "E1-2",
    lessonId: "E1",
    page: 2,
    title: "Lockout and tagout",
    status: "approved",
    ...R,
    body: [
      "Lockout means putting your own padlock on the breaker or disconnect so nobody can turn the circuit back on while you work. Tagout means hanging a tag with your name, the date and why the circuit is off.",
      "Each learner has one personal lock and one key. Never lend your key and never remove someone else's lock.",
      "Before you lock out, tell the instructor which circuit you are isolating and write the circuit number on your tag.",
    ],
  },
  {
    id: "E1-3",
    lessonId: "E1",
    page: 3,
    title: "Testing for dead: live-dead-live",
    status: "approved",
    ...R,
    body: [
      "After lockout you still test before you touch. Use the live-dead-live method: first prove your voltage tester works on a known live source, then test the circuit you locked out, then prove the tester again on the known live source.",
      "In the beginner shop the known live source is the instructor's proving unit. Ask the instructor for it; never use a live receptacle on your own.",
      "If the tester shows voltage on the locked-out circuit, stop, step back and call the instructor.",
    ],
  },
  {
    id: "E1-4",
    lessonId: "E1",
    page: 4,
    title: "PPE for the electrical bay",
    status: "approved",
    ...R,
    body: [
      "Wear safety glasses and closed-toe safety boots in the electrical bay at all times. Remove rings, watches and metal jewellery before working on a board.",
      "Use insulated screwdrivers and keep the work area dry. Report any damaged tool or cord to the instructor and tag it out of service.",
    ],
  },

  // ---------- E2 Switch loop ----------
  {
    id: "E2-1",
    lessonId: "E2",
    page: 1,
    title: "Parts of a switch loop",
    status: "approved",
    ...R,
    body: [
      "A switch loop controls a light from a switch when the power cable arrives at the light box first. You need: a ceiling (octagon) box for the light, a device box for the switch, a single-pole switch, a lamp holder, NMD90 14/2 cable, marrettes (wire connectors) and black electrical tape.",
      "NMD90 14/2 cable has a black insulated conductor, a white insulated conductor and a bare copper bonding conductor.",
      "A single-pole switch has two brass terminal screws and one green bonding screw. It turns one light on or off from one place.",
    ],
  },
  {
    id: "E2-2",
    lessonId: "E2",
    page: 2,
    title: "Conductor colours and names",
    status: "approved",
    ...R,
    body: [
      "Line (supply hot): the black conductor that brings power from the panel. Neutral: the white conductor that carries current back to the panel. Bond: the bare copper (or green) conductor that connects metal parts to ground. In Canada we call it the bonding conductor; some people say ground wire.",
      "The switch must always interrupt the hot conductor, never the neutral. A switch on the neutral leaves the lamp holder live even when the light is off.",
      "The switch leg is the conductor that carries power from the switch back to the light. It is only live when the switch is on.",
    ],
  },
  {
    id: "E2-3",
    lessonId: "E2",
    page: 3,
    title: "Wiring the switch loop",
    status: "approved",
    ...R,
    body: [
      "In the light box, the incoming supply cable's white neutral connects directly to the lamp holder's silver screw. The incoming black line connects to the white conductor of the loop cable that runs down to the switch.",
      "Because that white conductor now carries line voltage, it must be re-identified: wrap black tape around it at both ends (light box and switch box). Your instructor will show you the code rule that allows this.",
      "In the switch box, the re-identified white (line) goes to one brass screw and the black goes to the other brass screw. The black is the switch leg; in the light box it connects to the lamp holder's brass screw.",
      "All bare bonding conductors are joined together in each box with a marrette, with a pigtail to the green screw on the switch and to the box if it is metal.",
    ],
  },
  {
    id: "E2-4",
    lessonId: "E2",
    page: 4,
    title: "Practice board activity: label the loop",
    status: "approved",
    ...R,
    body: [
      "On the practice board, the light box sits on the top left and the switch box on the bottom right. Before you strip or connect anything, label every conductor on the board: line, neutral, switch leg, re-identified line, or bond.",
      "Take a photo of your labelled board and upload it in the ShopReady app. The tutor checks your labels against this lesson and tells you which page to re-read.",
      "Do not ask for the board to be energized. The instructor checks your finished board with the training panel locked out first, then runs the supervised power-up test.",
    ],
  },
  {
    id: "E2-5",
    lessonId: "E2",
    page: 5,
    title: "Common mistakes",
    status: "approved",
    ...R,
    body: [
      "Forgetting to re-identify the white conductor in the loop cable. The next electrician will assume it is a neutral.",
      "Putting the switch on the neutral instead of the hot. The light turns off but the lamp holder stays live.",
      "Leaving the bonding conductor unconnected at the switch's green screw.",
      "Nicking the insulation when stripping. Strip only what fits under the screw or in the marrette, and twist conductors clockwise under the screw.",
    ],
  },
  {
    id: "E2-6",
    lessonId: "E2",
    page: 6,
    title: "Three-way switches",
    status: "pending",
    source: "Uploaded slide deck, awaiting review",
    body: [
      "A three-way switch circuit controls one light from two locations, such as the top and bottom of a staircase. It uses two three-way switches and a 14/3 cable between them.",
      "A three-way switch has one common terminal (dark screw) and two traveller terminals (brass screws). The red and black conductors of the 14/3 cable are the travellers between the two switches.",
    ],
  },

  // ---------- E3 Wiring faults ----------
  {
    id: "E3-1",
    lessonId: "E3",
    page: 1,
    title: "Continuity testing",
    status: "approved",
    ...R,
    body: [
      "A continuity tester shows whether two points are joined by copper. It is only for a de-energized board: lock out, test for dead, disconnect the supply and take the lamp out before you start.",
      "Put the tester on both ends of one conductor. A reading means the conductor is whole. No reading means it is broken somewhere along its length.",
      "Check a single-pole switch across its two brass screws. It should be open when off and closed when on. Open both ways or closed both ways means the switch is bad.",
    ],
  },
  {
    id: "E3-2",
    lessonId: "E3",
    page: 2,
    title: "Narrowing down a wiring fault",
    status: "approved",
    ...R,
    body: [
      "Start from the symptom. A light that never comes on has an open in its path. A light that stays on has a switch that never opens. A breaker that trips when the switch goes on has the switch leg touching neutral or bond.",
      "Pick the test that rules out about half of what is left, not the one closest to your hand. Write down every reading.",
      "You have found the fault when it is the only one that explains the symptom and every reading. If two still fit, test again before you take anything apart.",
    ],
  },

  // ---------- P1 Sink drain ----------
  {
    id: "P1-1",
    lessonId: "P1",
    page: 1,
    title: "Parts of a sink drain",
    status: "approved",
    ...R,
    body: [
      "A kitchen sink drain, from top to bottom: the basket strainer in the sink, the tailpiece (a straight pipe from the strainer), the P-trap (a J-bend that holds water), the trap arm (the horizontal pipe to the wall), and the sanitary tee in the wall that connects to the drain and the vent.",
      "Slip-joint nuts and washers join the tailpiece, J-bend and trap arm. The tapered side of each slip-joint washer faces the fitting, not the nut.",
    ],
  },
  {
    id: "P1-2",
    lessonId: "P1",
    page: 2,
    title: "Why every fixture needs a trap",
    status: "approved",
    ...R,
    body: [
      "The trap holds a small amount of water called the trap seal. The trap seal stops sewer gas in the drain system from coming up through the sink into the room.",
      "Every fixture needs a trap. A sink drain without a trap lets sewer gas into the building, and that is a health hazard and a code violation.",
      "A trap must be accessible so it can be taken apart and cleaned.",
    ],
  },
  {
    id: "P1-3",
    lessonId: "P1",
    page: 3,
    title: "Venting and the trap arm",
    status: "approved",
    ...R,
    body: [
      "The vent lets air into the drain system. Without a vent, water rushing down the drain can siphon the water out of the trap and break the trap seal.",
      "The trap arm runs from the trap to the sanitary tee at the wall, sloping down toward the wall. The code sets a maximum trap arm length for each pipe size; check the table in your code book before you cut.",
      "S-traps are not permitted: they siphon their own trap seal. Corrugated flexible drain pipe is not permitted either, because the ridges catch debris and it cannot hold a proper slope.",
    ],
  },
  {
    id: "P1-4",
    lessonId: "P1",
    page: 4,
    title: "Practice bay activity: assemble a sink drain",
    status: "approved",
    ...R,
    body: [
      "At the plumbing practice bay, assemble a single-bowl sink drain from the basket strainer to the wall stub-out. Choose the fittings in order: tailpiece, trap, trap arm, then the connection at the wall.",
      "Hand-tighten slip-joint nuts, then a quarter turn with slip-joint pliers. Do not over-tighten plastic nuts.",
      "Leak test: fill the sink, pull the stopper and check every joint with a dry paper towel. Fix any drip before the instructor signs off.",
    ],
  },
  {
    id: "P1-5",
    lessonId: "P1",
    page: 5,
    title: "Dishwasher connection",
    status: "pending",
    source: "Uploaded instructor notes, awaiting review",
    body: [
      "A dishwasher drain hose connects to a dishwasher tailpiece (a tailpiece with a side branch) above the trap. The hose must have a high loop or an air gap so dirty water cannot flow back into the dishwasher.",
    ],
  },

  // ---------- P2 Plumbing shop safety ----------
  {
    id: "P2-1",
    lessonId: "P2",
    page: 1,
    title: "Hot work and gas are supervised-only",
    status: "approved",
    ...R,
    body: [
      "Soldering copper, using a torch or any open flame is hot work. Hot work is supervised-only for beginners: an instructor must be present, a fire extinguisher must be within reach and the hot-work checklist must be signed.",
      "Beginners never connect, disconnect or test gas lines or gas appliances. Gas work is done only by an instructor or a licensed gas technician.",
      "If you smell gas, do not touch any switch, leave the bay and tell an instructor immediately.",
    ],
  },
  {
    id: "P2-2",
    lessonId: "P2",
    page: 2,
    title: "PPE and housekeeping in the plumbing bay",
    status: "approved",
    ...R,
    body: [
      "Wear safety glasses and gloves when cutting pipe or using primer and cement. Keep primer and cement containers closed when not in use and work with the bay ventilation on.",
      "Wipe up water on the floor immediately; a wet floor is the most common injury in the plumbing bay.",
    ],
  },

  // ---------- P3 Drain faults ----------
  {
    id: "P3-1",
    lessonId: "P3",
    page: 1,
    title: "What a drain symptom tells you",
    status: "approved",
    ...R,
    body: [
      "A sewer smell means the trap has lost its water. The usual causes are a missing vent, a blocked vent or an S-trap. A gurgle while the sink empties points the same way.",
      "A sink that empties slowly has something in the way or a trap arm that falls the wrong way. A level on the arm tells you which.",
      "Water in the cabinet comes from a slip joint. Dry every joint, run the water and touch each one with a dry paper towel.",
    ],
  },
  {
    id: "P3-2",
    lessonId: "P3",
    page: 2,
    title: "Checking a drain in order",
    status: "approved",
    ...R,
    body: [
      "Look before you loosen. Check the water in the trap, the fitting at the wall and the slope of the arm while everything is still together.",
      "Change one thing, then run the leak test again. If you change two, you won't know which one fixed it.",
    ],
  },
];

export function lessonById(id: string): Lesson | undefined {
  return lessons.find((l) => l.id === id);
}
