import { NextResponse } from "next/server";
import { BOARD, checkBoard, normaliseLabel, type WireLabel } from "@/lib/activities";
import { aiEnabled, aiReadBoardPhoto } from "@/lib/ai";
import { createEscalation, logEvent } from "@/lib/store";

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof TYPES)[number];

/**
 * A learner's own photo of the labelled board. With a key, Claude reads the
 * labels off the photo and the check runs in code. Without a key (or if the
 * photo is unreadable) it goes to the instructor's review queue instead.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  const learner = String(form?.get("learner") ?? "Learner");
  if (!(file instanceof File) || !TYPES.includes(file.type as ImageType) || file.size > 5_000_000)
    return NextResponse.json({ error: "Upload a JPEG, PNG or WebP photo under 5 MB." }, { status: 400 });

  const toInstructor = (why: string) => {
    const esc = createEscalation({ question: `Photo of switch-loop board: ${why}`, learner, reason: "photo_review", nearMiss: ["E2-4"] });
    logEvent("escalated", "photo");
    return NextResponse.json({ mode: "instructor", escalationId: esc.id, why });
  };

  if (!aiEnabled()) return toInstructor("photo check runs with the AI key; saved for instructor review");

  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const reading = await aiReadBoardPhoto(base64, file.type as ImageType);
    if (!reading || !reading.readable || reading.wires.length === 0) return toInstructor("photo was not clear enough to read");

    // Match each conductor read from the photo to the board key by box + insulation, in order.
    const labels: Record<string, WireLabel | null> = {};
    const used = new Set<string>();
    for (const w of reading.wires) {
      const insulation = w.insulation.toLowerCase();
      const match = BOARD.find(
        (b) =>
          !used.has(b.id) &&
          (w.box === "unknown" || b.box === w.box) &&
          (b.insulation === "bare" ? /bare|copper|green/.test(insulation) : insulation.includes(b.insulation.split(",")[0]) && (b.insulation.includes("tape") === /tape|marked/.test(insulation))),
      );
      if (match) {
        used.add(match.id);
        labels[match.id] = normaliseLabel(w.label);
      }
    }
    const result = checkBoard(labels);
    logEvent("activity", `switch-loop photo ${result.score}/${result.total}`);
    return NextResponse.json({ mode: "ai", reading, ...result });
  } catch {
    return toInstructor("AI service unavailable");
  }
}
