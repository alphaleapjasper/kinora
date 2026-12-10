import { PIP_SHOTS, pipSvg } from "@/lib/landing-art";

export function generateStaticParams() {
  return PIP_SHOTS.map((_, i) => ({ n: `${i}.svg` }));
}

export async function GET(_req: Request, ctx: { params: Promise<{ n: string }> }) {
  const i = Number((await ctx.params).n.replace(/\.svg$/, ""));
  if (!Number.isInteger(i) || i < 0 || i >= PIP_SHOTS.length) return new Response("Not found", { status: 404 });
  return new Response(pipSvg(i), { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" } });
}
