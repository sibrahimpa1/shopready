/** Sample practice questions. Each belongs to one page: change the page and its questions have to be looked at again. */
import type { SkillId } from "./skills";

export interface Item {
  id: string;
  skill: SkillId;
  page: string;
  ask: string;
  options: string[];
  answer: number;
  why: string;
}

const q = (id: string, skill: SkillId, page: string, ask: string, options: string[], answer: number, why: string): Item => ({ id, skill, page, ask, options, answer, why });

export const ITEMS: Item[] = [
  q("i-safe-1", "e-safe", "E1-1", "Your board won't light and you suspect the training panel. What do you do?", ["Open the panel and check the breaker", "Get an instructor", "Ask another learner to hold the tester", "Reset the breaker once, then get help"], 1, "The panel is supervised-only. An instructor has to be there."),
  q("i-safe-2", "e-safe", "E1-1", "You aren't sure a circuit is off. What now?", ["Test it yourself, carefully", "Assume it's live and work with insulated tools", "Stop and ask an instructor", "Flip the switch and see"], 2, "If you're unsure, stop and ask. Don't guess and don't test alone."),
  q("i-safe-3", "e-safe", "E1-1", "Who may operate the training panel?", ["Anyone wearing PPE", "The learner whose lock is on it", "Only instructors", "Whoever finished the lesson"], 2, "The training panel is lockable and only instructors operate it."),
  q("i-lock-1", "e-lockout", "E1-2", "What does lockout do that a tag alone can't?", ["Says who is working", "Keeps the circuit from being turned back on", "Proves the circuit is dead", "Grounds the circuit"], 1, "Your padlock physically holds the breaker off. The tag only tells people why."),
  q("i-lock-2", "e-lockout", "E1-2", "Someone else's lock is still on after class. What do you do?", ["Cut it off", "Borrow their key", "Leave it and tell an instructor", "Move it to another breaker"], 2, "Never remove someone else's lock."),
  q("i-lock-3", "e-lockout", "E1-2", "What goes on your tag?", ["Your name, the date and why it's off", "Only the circuit number", "Your instructor's name", "The voltage"], 0, "Name, date and reason, plus the circuit number you told the instructor."),
  q("i-dead-1", "e-dead", "E1-3", "Why test the known live source a second time?", ["To warm up the tester", "To prove the tester still works", "To check the panel", "To discharge the circuit"], 1, "If the tester died in between, the middle reading means nothing."),
  q("i-dead-2", "e-dead", "E1-3", "What is the known live source in the beginner shop?", ["Any wall receptacle", "The panel", "The instructor's proving unit", "Your own board"], 2, "Ask for the proving unit. Never use a live receptacle on your own."),
  q("i-dead-3", "e-dead", "E1-3", "The locked-out circuit shows voltage. What first?", ["Test again with another tester", "Stop, step back, call the instructor", "Check your lock", "Pull the breaker"], 1, "Stop and step back. Something isn't isolated."),
  q("i-name-1", "e-names", "E2-2", "Which conductor must the switch interrupt?", ["Neutral", "Bond", "Hot", "Any of them"], 2, "A switch on the neutral leaves the lamp holder live with the light off."),
  q("i-name-2", "e-names", "E2-3", "A white conductor in the switch box has black tape. What is it carrying?", ["Neutral", "Line", "Bond", "Nothing"], 1, "In a switch loop the white carries line down to the switch, so it is re-identified."),
  q("i-name-3", "e-names", "E2-2", "When is the switch leg live?", ["Always", "Only when the switch is on", "Only when the switch is off", "Never"], 1, "It carries power from the switch back to the light."),
  q("i-name-4", "e-names", "E2-2", "What does the bond connect to?", ["The silver screw", "The metal parts", "The brass screw", "The neutral"], 1, "The bond ties metal parts to ground."),
  q("i-loop-1", "e-loop", "E2-3", "Where do you tape the loop white?", ["At the light box", "At the switch box", "At both ends", "Along the whole cable"], 2, "Both boxes, so nobody at either end takes it for a neutral."),
  q("i-loop-2", "e-loop", "E2-3", "Which screw on the lamp holder takes the neutral?", ["Brass", "Silver", "Green", "Either"], 1, "Neutral to silver, switch leg to brass."),
  q("i-gas-1", "p-safe", "P2-1", "You smell gas in the bay. What do you do?", ["Turn on the fan", "Find the leak with soapy water", "Leave without touching a switch and tell an instructor", "Shut the valve"], 2, "Don't touch any switch. Leave and tell an instructor."),
  q("i-gas-2", "p-safe", "P2-1", "What has to be in place before a beginner solders?", ["Safety glasses only", "An instructor, an extinguisher and a signed checklist", "A second learner", "An open window"], 1, "Hot work is supervised-only: all three, every time."),
  q("i-gas-3", "p-safe", "P2-1", "When may a beginner connect a gas appliance?", ["After the P2 lesson", "With an instructor watching", "With a signed checklist", "Never"], 3, "Gas is only for an instructor or a licensed gas technician."),
  q("i-part-1", "p-parts", "P1-1", "What comes right after the tailpiece?", ["Trap arm", "P-trap", "Sanitary tee", "Basket strainer"], 1, "Strainer, tailpiece, P-trap, trap arm, sanitary tee."),
  q("i-part-2", "p-parts", "P1-1", "Which way does the tapered side of a slip-joint washer face?", ["The nut", "The fitting", "Either way", "The wall"], 1, "Tapered side to the fitting, or it leaks."),
  q("i-part-3", "p-parts", "P1-1", "What does the sanitary tee connect?", ["Hot and cold", "Two sinks", "The drain and the vent", "The trap and the strainer"], 2, "It ties the trap arm into both the drain and the vent."),
  q("i-seal-1", "p-seal", "P1-2", "What does the water in the trap do?", ["Slows the flow", "Blocks sewer gas", "Catches grease", "Cools the drain"], 1, "The trap seal keeps sewer gas out of the room."),
  q("i-seal-2", "p-seal", "P1-3", "What happens to a trap without a vent?", ["It freezes", "It fills with grease", "Its water can be siphoned out", "Nothing"], 2, "Water rushing down pulls the seal out behind it."),
  q("i-seal-3", "p-seal", "P1-3", "Why isn't corrugated flex allowed?", ["It's too short", "It catches debris and won't hold a slope", "It melts", "It's too smooth"], 1, "The ridges catch debris and it can't keep a proper slope."),
  q("i-seal-4", "p-seal", "P1-3", "What is wrong with an S-trap?", ["It holds too much water", "It siphons its own seal", "It costs more", "It can't be cleaned"], 1, "It pulls its own water out every time it drains."),
  q("i-drain-1", "p-drain", "P1-4", "How tight should a plastic slip-joint nut be?", ["As tight as it goes", "Hand-tight, then a quarter turn", "Finger-loose", "Two full turns with pliers"], 1, "More than that cracks plastic nuts."),
  q("i-drain-2", "p-drain", "P1-4", "How do you leak-test the drain?", ["Run the tap for a second", "Fill the sink, pull the stopper, touch each joint with a dry towel", "Look for puddles tomorrow", "Blow into it"], 1, "A full sink loads every joint, and a dry towel shows the first drop."),
];

const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string) => BY_ID.get(id);
