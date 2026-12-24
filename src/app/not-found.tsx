import { MapPinOff } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-md content-center px-3">
      <div className="card grid justify-items-center gap-4 px-6 py-10 text-center">
        <span className="tile">
          <MapPinOff size={20} aria-hidden="true" />
        </span>
        <h1>Nothing here</h1>
        <Link href="/" className="btn btn-go">
          Back to the start
        </Link>
      </div>
    </main>
  );
}
