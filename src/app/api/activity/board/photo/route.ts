import { BOARD, checkBoard, normaliseLabel, type WireLabel } from "@/lib/activities";
import { aiEnabled, aiReadBoardPhoto } from "@/lib/ai";
import { HttpError, json, readBody, route } from "@/lib/api";
import { sniffImage } from "@/lib/images";
import { logEvent, saveQuestion } from "@/lib/store";

const MAX = 5_000_000;

/**
 * A learner's own photo of the labelled board. With a key, Claude reads the
 * labels off the photo and the check runs in code. Without a key (or if the
 * photo is unreadable) the photo itself goes to the instructor.
 */
export const POST = route({ role: "learner", perMinute: 6 }, async ({ req, user }) => {
  const raw = await readBody(req, MAX + 10_000);
  const form = await new Response(raw, { headers: { "content-type": req.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File) || file.size > MAX) throw new HttpError(400, "Send a JPEG, PNG or WebP photo under 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) throw new HttpError(400, "Send a JPEG, PNG or WebP photo under 5 MB.");
  const id = form?.get("id");
  const clientId = typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : crypto.randomUUID();

  const toInstructor = (why: string) => {
    const q = saveQuestion({
      clientId,
      learnerId: user.id,
      question: "Check the labels on my switch-loop board",
      outcome: { kind: "photo", why },
      near: ["E2-4"],
      photo: { type, bytes },
    });
    return json({ mode: "instructor", question: q });
  };

  if (!aiEnabled()) return toInstructor("Photo reading is off");
  let reading;
  try {
    reading = await aiReadBoardPhoto(Buffer.from(bytes).toString("base64"), type);
  } catch {
    return toInstructor("Photo reading was unavailable");
  }
  if (!reading || !reading.readable || reading.wires.length === 0) return toInstructor("The photo wasn't clear enough to read");

  // Match each conductor read from the photo to the board key by box + insulation, in order.
  const labels: Record<string, WireLabel | null> = {};
  const used = new Set<string>();
  for (const w of reading.wires) {
    const insulation = w.insulation.toLowerCase();
    const match = BOARD.find(
      (b) =>
        !used.has(b.id) &&
        (w.box === "unknown" || b.box === w.box) &&
        (b.insulation === "bare"
          ? /bare|copper|green/.test(insulation)
          : insulation.includes(b.insulation.split(",")[0]) && b.insulation.includes("tape") === /tape|marked/.test(insulation)),
    );
    if (match) {
      used.add(match.id);
      labels[match.id] = normaliseLabel(w.label);
    }
  }
  const result = checkBoard(labels);
  logEvent(user.name, "practice", `switch-loop photo ${result.score}/${result.total}`);
  return json({ mode: "ai", read: reading.wires.length, ...result });
});
