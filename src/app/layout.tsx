import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@xyflow/react/dist/style.css";
import "./globals.css";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: "Kinora · Direct anything",
  description: "The AI film studio anyone can direct: shorts, reels, dramas, kids' lessons and ads, with a Director on every screen.",
};

export const viewport: Viewport = {
  themeColor: "#08080b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        {/* Everything below depends on the URL and on browser storage, so it streams in on the client. */}
        <Suspense fallback={<div className="h-dvh bg-ink-950" />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
