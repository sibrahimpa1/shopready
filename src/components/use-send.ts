"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Send a change, show what went wrong, reload what the page shows. Returns the reply, or null if it failed. */
export function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send<T = Record<string, unknown>>(url: string, body: unknown, method = "POST"): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        if (res.status === 409) router.refresh();
        return null;
      }
      router.refresh();
      return data;
    } catch {
      setError("No connection. Nothing was changed.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { send, busy, error, setError };
}
