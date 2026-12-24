"use client";
import { ArrowRight, ClipboardCheck, GraduationCap } from "lucide-react";
import { useState } from "react";
import type { User } from "@/content/roster";
import { at } from "@/lib/base";
import { forgetDevice } from "@/lib/device";
import { Mark } from "./shell";
import { Alert, Avatar, Chip } from "./ui";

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
    <main className="mx-auto grid min-h-dvh max-w-4xl content-center gap-6 px-3 py-10 md:px-6">
      <h1 className="flex items-center justify-center gap-3">
        <Mark /> ShopReady
      </h1>
      {error && <Alert>{error}</Alert>}
      {people ? (
        <>
          <div className="grid items-start gap-4 md:grid-cols-[1fr_2fr] md:gap-5">
            {(["instructor", "learner"] as const).map((role) => (
              <section key={role} className="card pad">
                <Chip icon={role === "instructor" ? <ClipboardCheck size={13} /> : <GraduationCap size={13} />}>{role === "instructor" ? "Instructors" : "Learners"}</Chip>
                <ul className={`-mx-2 mt-3 grid gap-1 ${role === "learner" ? "sm:grid-cols-2" : ""}`}>
                  {people
                    .filter((p) => p.role === role)
                    .map((p) => (
                      <li key={p.id}>
                        <button disabled={busy} onClick={() => go(p.id)} className="group flex min-h-14 w-full items-center gap-3 rounded px-2 text-left text-md font-semibold transition-colors hover:bg-soft">
                          <Avatar name={p.name} />
                          <span className="flex-1">{p.name}</span>
                          <ArrowRight size={17} aria-hidden="true" className="text-accent-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                        </button>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="text-center text-sm text-mute">
            Demo data.{" "}
            <a href="https://github.com/sibrahimpa1/shopready" className="link">
              Code on GitHub
            </a>
          </p>
        </>
      ) : (
        <form
          className="card pad mx-auto grid w-full max-w-sm gap-4"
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
    </main>
  );
}
