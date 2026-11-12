import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SwRegister } from "@/components/sw-register";

// Every page shows whether an API key is configured, so render at request time.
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen font-sans">
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
