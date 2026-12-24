import type { Metadata, Viewport } from "next";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "./globals.css";

// Pages depend on who is signed in and carry a per-request script nonce.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ShopReady: AI tutor for skilled-trades beginners",
  description:
    "A phone tutor that answers only from instructor-approved materials, checks beginner electrical and plumbing practice tasks, and hands anything it can't back up to an instructor.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#14181f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}
