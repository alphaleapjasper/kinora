import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cacheLife } from "next/cache";

export const OG_SIZE = { width: 1200, height: 630 };

async function loadFontData(): Promise<Uint8Array[]> {
  "use cache";
  cacheLife("max");
  const nm = join(process.cwd(), "node_modules");
  const files = await Promise.all([
    readFile(join(nm, "@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff")),
    readFile(join(nm, "@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff")),
    readFile(join(nm, "geist/dist/fonts/geist-sans/Geist-Medium.ttf")),
  ]);
  return files.map((b) => new Uint8Array(b));
}

async function fonts() {
  const [serif, serifItalic, sans] = await loadFontData();
  return [
    { name: "Serif", data: serif.slice().buffer as ArrayBuffer, style: "normal" as const, weight: 400 as const },
    { name: "Serif", data: serifItalic.slice().buffer as ArrayBuffer, style: "italic" as const, weight: 400 as const },
    { name: "Sans", data: sans.slice().buffer as ArrayBuffer, style: "normal" as const, weight: 500 as const },
  ];
}

const Mark = () => (
  <svg width="56" height="56" viewBox="0 0 40 40">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8b7cff" />
        <stop offset="0.5" stopColor="#ec6bc9" />
        <stop offset="1" stopColor="#ff9e5e" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="11" fill="url(#g)" />
    <path d="M13 10.5v19M13 20l10-9.5M17 16.5l9 13" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <circle cx="29" cy="11.5" r="2.4" fill="#fff" />
  </svg>
);

/** Branded 1200×630 social card: eyebrow, serif headline, optional poster on the right. */
export async function ogCard({ eyebrow, title, accent, poster }: { eyebrow: string; title: string; accent?: string; poster?: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#08080b", position: "relative", fontFamily: "Sans" }}>
        <div style={{ position: "absolute", right: -160, top: -120, width: 720, height: 720, borderRadius: 720, background: "radial-gradient(circle, rgba(236,107,201,0.55) 0%, rgba(139,124,255,0.35) 35%, rgba(8,8,11,0) 70%)", display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", width: poster ? 780 : "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Mark />
            <span style={{ fontSize: 34, color: "#f6f4ef" }}>Kinora</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 24, letterSpacing: 4, textTransform: "uppercase", color: "#ec6bc9" }}>{eyebrow}</span>
            <span style={{ marginTop: 16, fontFamily: "Serif", fontSize: poster ? 76 : 92, lineHeight: 1.02, color: "#f6f4ef", display: "flex", flexDirection: "column" }}>
              <span>{title}</span>
              {accent && <span style={{ fontStyle: "italic", color: "#ff9e5e" }}>{accent}</span>}
            </span>
          </div>
          <span style={{ fontSize: 24, color: "#9c99a5" }}>Open-source AI film studio · kinora</span>
        </div>
        {poster && (
          <div style={{ display: "flex", alignItems: "center", paddingRight: 72 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={poster} width={300} height={533} style={{ borderRadius: 28, border: "2px solid rgba(255,255,255,0.12)" }} alt="" />
          </div>
        )}
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts() },
  );
}
