import type { Metadata, Viewport } from "next";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "./globals.css";

// Pages depend on who is signed in and carry a per-request script nonce.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "ShopReady", template: "%s · ShopReady" },
  description: "Practice, questions and sign-off for beginners in the electrical and plumbing shop.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#ff7a1a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}
