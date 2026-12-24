/** Days as the shop sees them: a class at eight in the evening is still today. On a server the TZ variable says where the shop is. */
export function dayOf(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Fri, Jan 1" on the same calendar. */
export const dayName = (iso: string): string => new Date(iso).toLocaleDateString("en-CA", { weekday: "short", day: "numeric", month: "short" });
