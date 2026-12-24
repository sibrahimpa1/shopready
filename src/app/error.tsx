"use client";
import { TriangleAlert } from "lucide-react";

export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-md content-center px-3">
      <div className="card grid justify-items-center gap-4 px-6 py-10 text-center">
        <span className="tile">
          <TriangleAlert size={20} aria-hidden="true" />
        </span>
        <h1>This page didn&apos;t load</h1>
        {error.digest && <p className="text-mute">Reference {error.digest}</p>}
        <button onClick={reset} className="btn btn-go">
          Try again
        </button>
      </div>
    </main>
  );
}
