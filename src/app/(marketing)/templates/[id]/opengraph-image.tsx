import { OG_SIZE, ogCard } from "@/server/og/render";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { templateArt } from "@/lib/template-art";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Kinora AI video template";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const t = getTemplate((await params).id) ?? TEMPLATES[0];
  const url = templateArt(t, "9:16");
  const svg = decodeURIComponent(url.slice(url.indexOf(",") + 1));
  const poster = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return ogCard({ eyebrow: `${t.genre} template`, title: t.title, poster });
}
