import type { Metadata, Viewport } from "next";
import "./globals.css";

// Pages depend on who is signed in and carry a per-request script nonce.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "ShopReady", template: "%s · ShopReady" },
  description: "Practice, questions and sign-off for beginners in the electrical and plumbing shop.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#c2410c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}
