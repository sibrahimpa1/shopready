/** Sliding-window counters, in memory: per process, reset on restart. */
const hits = new Map<string, number[]>();

export function allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  if (hits.size > 5000) for (const [k, v] of hits) if (v[v.length - 1] < now - 3_600_000) hits.delete(k);
  const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export const resetLimits = () => hits.clear();
