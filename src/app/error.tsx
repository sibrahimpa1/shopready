"use client";

export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-2 py-16">
      <div className="sheet p-8">
        <h1 className="sign text-2xl">This page didn&apos;t load</h1>
        {error.digest && <p className="mt-2 text-mute">Reference {error.digest}</p>}
        <button onClick={reset} className="btn btn-go mt-5">
          Try again
        </button>
      </div>
    </main>
  );
}
