import { TEMPLATES, getTemplate } from "@/lib/templates";
import { templateArt } from "@/lib/template-art";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

/** A template's poster art as a static, long-cached SVG (keeps it out of the page HTML). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const t = getTemplate((await ctx.params).id);
  if (!t) return new Response("Not found", { status: 404 });
  const dataUrl = templateArt(t, "9:16");
  const svg = decodeURIComponent(dataUrl.slice(dataUrl.indexOf(",") + 1));
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" } });
}
