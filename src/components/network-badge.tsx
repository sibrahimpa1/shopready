"use client";
import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

export function NetworkBadge() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online ? (
    <span className="ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium text-emerald-600" title="Lessons are also saved on this phone">
      <Wifi className="h-3.5 w-3.5" /> Saved offline
    </span>
  ) : (
    <span className="ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
      <WifiOff className="h-3.5 w-3.5" /> Offline: lessons still work
    </span>
  );
}
