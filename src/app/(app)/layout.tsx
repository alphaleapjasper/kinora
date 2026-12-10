import type { Metadata } from "next";
import "@xyflow/react/dist/style.css";
import { Suspense } from "react";
import { GeistMono } from "geist/font/mono";
import { AppShell } from "@/components/shell/AppShell";

/** The studio itself: local-first, client-rendered, and not meant for search engines. */
export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Everything below depends on the URL and on browser storage, so it streams in on the client.
    <div className={GeistMono.variable}>
      <Suspense fallback={<div className="h-dvh bg-ink-950" />}>
        <AppShell>{children}</AppShell>
      </Suspense>
    </div>
  );
}
