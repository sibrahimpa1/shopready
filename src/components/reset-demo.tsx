"use client";
import { RotateCcw } from "lucide-react";
import { useSend } from "./use-send";

export function ResetDemo() {
  const { send, busy, error } = useSend();
  return (
    <section className="card pad flex flex-wrap items-center justify-between gap-3">
      <span className="font-semibold">{error ?? "Demo data"}</span>
      <button disabled={busy} onClick={() => send("/api/reset", {})} className="btn btn-small">
        <RotateCcw size={15} aria-hidden="true" />
        Put it back to the start
      </button>
    </section>
  );
}
