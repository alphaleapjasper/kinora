import { OG_SIZE, ogCard } from "@/server/og/render";

export const alt = "Kinora: direct anything, no experience needed. The open-source AI film studio.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return ogCard({ eyebrow: "AI film studio", title: "Direct anything.", accent: "No experience needed." });
}
