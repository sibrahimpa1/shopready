"use client";
import { useSend } from "./use-send";

export function ResetDemo() {
  const { send, busy, error } = useSend();
  return (
    <section className="sheet flex flex-wrap items-center justify-between gap-3 p-5 md:px-7">
      <span className="text-mute">{error ?? "Demo data"}</span>
      <button disabled={busy} onClick={() => send("/api/reset", {})} className="btn btn-small">
        Put it back to the start
      </button>
    </section>
  );
}
