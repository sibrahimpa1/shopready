"use client";
import { useState } from "react";
import type { User } from "@/content/roster";
import { at } from "@/lib/base";
import { forgetDevice } from "@/lib/device";
import { Bolt } from "./shell";

/** The sign-in sheet by the shop door. The demo lists everyone; with codes set up it asks for a name and a code. */
export function SignIn({ people, need }: { people: User[] | null; need?: "learner" | "instructor" }) {
  const [error, setError] = useState<string | null>(need ? `That page is for ${need}s. ${people ? "Pick a name to open it." : "Sign in to open it."}` : null);
  const [busy, setBusy] = useState(false);

  async function go(user: string, code?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user, code }) });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      await forgetDevice();
      location.assign(at(data.home));
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-2 py-6 sm:px-4 md:py-16">
      <h1 className="flex items-center gap-2 px-3 pb-4">
        <Bolt /> <span className="sign text-2xl">ShopReady</span>
      </h1>
      <div className="sheet p-5 md:p-8">
        {error && (
          <p role="alert" className="mb-5 font-semibold text-stop">
            {error}
          </p>
        )}
        {people ? (
          <>
            <div className="grid gap-8 sm:grid-cols-[1fr_2fr]">
              {(["learner", "instructor"] as const).map((role) => (
                <section key={role} className={role === "learner" ? "sm:order-2" : ""}>
                  <h2 className="sign text-lg">{role === "instructor" ? "Instructors" : "Learners"}</h2>
                  <ul className={`mt-1 ${role === "learner" ? "sm:columns-2 sm:gap-8" : ""}`}>
                    {people
                      .filter((p) => p.role === role)
                      .map((p) => (
                        <li key={p.id} className="break-inside-avoid border-b border-line">
                          <button disabled={busy} onClick={() => go(p.id)} className="min-h-12 w-full text-left text-base font-semibold hover:underline">
                            {p.name}
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
            <p className="mt-6 text-sm text-mute">
              Demo data.{" "}
              <a href="https://github.com/sibrahimpa1/shopready" className="link">
                Code on GitHub
              </a>
            </p>
          </>
        ) : (
          <form
            className="grid max-w-sm gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void go(String(f.get("user")).trim(), String(f.get("code")));
            }}
          >
            <label className="grid gap-1.5 font-semibold">
              Name
              <input name="user" autoComplete="username" autoCapitalize="none" required className="field font-normal" />
            </label>
            <label className="grid gap-1.5 font-semibold">
              Code
              <input name="code" type="password" autoComplete="current-password" required className="field font-normal" />
            </label>
            <button disabled={busy} className="btn btn-go">
              Sign in
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
