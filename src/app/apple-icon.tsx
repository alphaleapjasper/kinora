import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #8b7cff 0%, #ec6bc9 50%, #ff9e5e 100%)" }}>
        <svg width="120" height="120" viewBox="0 0 40 40">
          <path d="M13 10.5v19M13 20l10-9.5M17 16.5l9 13" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="29" cy="11.5" r="2.4" fill="#fff" />
        </svg>
      </div>
    ),
    size,
  );
}
