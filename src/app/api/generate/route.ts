import { connection } from "next/server";
/**
 * Generation gateway (prototype). With FAL_KEY set, image and video requests go
 * to fal.ai's queue API; otherwise the client uses the built-in demo provider.
 * Model ids are configurable because catalogs change often: verify them against
 * fal's model pages before use. Production adds a durable queue, the model
 * router, moderation preflight and a credits ledger (TECHNICAL_DESIGN.md §7).
 */
export const maxDuration = 300;

const IMAGE_MODEL = process.env.FAL_IMAGE_MODEL ?? "fal-ai/flux/dev";
const VIDEO_MODEL = process.env.FAL_VIDEO_MODEL ?? "fal-ai/kling-video/v2.1/standard/image-to-video";

const sizeFor = (aspect: string) => (aspect === "9:16" ? "portrait_16_9" : aspect === "1:1" ? "square_hd" : "landscape_16_9");

export async function GET() {
  await connection(); // read env at request time, never prerender
  return Response.json({ enabled: Boolean(process.env.FAL_KEY), imageModel: IMAGE_MODEL, videoModel: VIDEO_MODEL });
}

export async function POST(req: Request) {
  const key = process.env.FAL_KEY;
  if (!key) return Response.json({ error: "No generation provider configured (set FAL_KEY)" }, { status: 501 });
  const body = (await req.json().catch(() => null)) as { kind?: string; prompt?: string; aspect?: string; imageUrl?: string } | null;
  if (!body?.prompt || (body.kind !== "image" && body.kind !== "video")) return Response.json({ error: "kind and prompt required" }, { status: 400 });
  const prompt = body.prompt.slice(0, 2000);
  const aspect = body.aspect ?? "16:9";
  if (body.kind === "video" && body.imageUrl && !/^https:\/\//.test(body.imageUrl)) {
    return Response.json({ error: "Video needs a hosted keyframe URL" }, { status: 400 });
  }
  const model = body.kind === "image" ? IMAGE_MODEL : VIDEO_MODEL;
  const input =
    body.kind === "image"
      ? { prompt, image_size: sizeFor(aspect), num_images: 1 }
      : { prompt, image_url: body.imageUrl, duration: "5", aspect_ratio: aspect };

  const headers = { Authorization: `Key ${key}`, "Content-Type": "application/json" };
  const submit = await fetch(`https://queue.fal.run/${model}`, { method: "POST", headers, body: JSON.stringify(input) });
  if (!submit.ok) return Response.json({ error: `Provider rejected the request (${submit.status})` }, { status: 502 });
  const { status_url, response_url } = (await submit.json()) as { status_url: string; response_url: string };

  const deadline = Date.now() + 280_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, body.kind === "image" ? 1000 : 3000));
    const st = await fetch(status_url, { headers });
    const s = (await st.json()) as { status?: string };
    if (s.status === "COMPLETED") break;
    if (s.status === "FAILED" || s.status === "ERROR") return Response.json({ error: "Generation failed" }, { status: 502 });
  }
  const res = await fetch(response_url, { headers });
  const out = (await res.json()) as { images?: { url: string }[]; video?: { url: string } };
  const url = body.kind === "image" ? out.images?.[0]?.url : out.video?.url;
  if (!url) return Response.json({ error: "Provider returned no media" }, { status: 502 });
  return Response.json({ url, model });
}
