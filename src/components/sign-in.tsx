"use client";
import { useState } from "react";
import type { User } from "@/content/roster";
import { forgetDevice } from "@/lib/device";

/** The sign-in sheet. In the demo it lists everyone; with codes set up it asks for an id and a code. */
export function SignIn({ people, need }: { people: User[] | null; need?: "learner" | "instructor" }) {
  const [error, setError] = useState<string | null>(need ? `That page is for ${need}s. Pick a name to open it.` : null);
  const [busy, setBusy] = useState(false);

  async function go(user: string, code?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user, code }) });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      await forgetDevice();
      location.assign(data.home);
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">ShopReady</h1>
      {error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
      {people ? (
        <div className="mt-6 grid gap-8 sm:grid-cols-[1fr_2fr]">
          {(["instructor", "learner"] as const).map((role) => (
            <section key={role}>
              <h2 className="mb-2 font-semibold">{role === "instructor" ? "Instructors" : "Learners"}</h2>
              <ul className={role === "learner" ? "grid gap-2 sm:grid-cols-2" : "grid gap-2"}>
                {people
                  .filter((p) => p.role === role)
                  .map((p) => (
                    <li key={p.id}>
                      <button disabled={busy} onClick={() => go(p.id)} className="w-full rounded-lg bg-white px-3 py-2.5 text-left ring-1 ring-slate-300 hover:ring-slate-500">
                        {p.name}
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <form
          className="mt-6 grid max-w-xs gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            go(String(f.get("user")).trim(), String(f.get("code")));
          }}
        >
          <label className="grid gap-1 text-sm font-medium">
            Name <input name="user" autoComplete="username" required className="rounded-lg border border-slate-400 bg-white px-3 py-2 text-base" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Code <input name="code" type="password" autoComplete="current-password" required className="rounded-lg border border-slate-400 bg-white px-3 py-2 text-base" />
          </label>
          <button disabled={busy} className="rounded-lg bg-ink-900 px-4 py-2.5 font-semibold text-white">Sign in</button>
        </form>
      )}
    </main>
  );
}
