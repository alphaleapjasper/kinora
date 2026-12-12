import { readMedia } from "@/server/media";

type Ctx = { params: Promise<{ file: string }> };

/** Generated media saved by the gateway. Names are random and content never changes, so it caches forever. */
export async function GET(_req: Request, ctx: Ctx) {
  const m = await readMedia((await ctx.params).file);
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(m.bytes), {
    headers: {
      "content-type": m.type,
      "content-length": String(m.bytes.byteLength),
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
