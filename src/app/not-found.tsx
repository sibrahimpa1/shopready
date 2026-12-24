import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-2 py-16">
      <div className="sheet p-8">
        <h1 className="sign text-2xl">Nothing here</h1>
        <Link href="/" className="btn mt-5">
          Back to the start
        </Link>
      </div>
    </main>
  );
}
