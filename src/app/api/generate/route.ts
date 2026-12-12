import { connection } from "next/server";
import { z } from "zod";
import { body, handle } from "@/server/http";
import { AppError } from "@/server/errors";
import { resolveInputImage } from "@/server/media";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { credentialRef, resolveCredential } from "@/server/providers/connections";
import { mediaAdapter } from "@/server/providers/registry";
import type { Credential } from "@/server/providers/http";
import { SITE_URL } from "@/lib/site";

/**
 * Generation gateway (prototype).
 *
 * - With a `credential`, the job runs on the person's own provider account (bring
 *   your own key) and is billed there, not in Kinora credits.
 * - Without one, image and video go to fal on the platform key (FAL_KEY), paid for
 *   in Kinora credits; with no FAL_KEY the browser uses the demo provider.
 *
 * Outputs are copied into Kinora's media store, because provider URLs expire
 * (TR-GW-006). Production adds the durable queue, router, moderation preflight
 * and server-side metering (TECHNICAL_DESIGN.md §7–8).
 */
export const maxDuration = 300;

const PLATFORM_IMAGE_MODEL = process.env.FAL_IMAGE_MODEL ?? "fal-ai/flux/dev";
const PLATFORM_VIDEO_MODEL = process.env.FAL_VIDEO_MODEL ?? "fal-ai/kling-video/v2.1/standard/image-to-video";

export async function GET() {
  await connection(); // read env at request time, never prerender
  return Response.json({ enabled: Boolean(process.env.FAL_KEY), imageModel: PLATFORM_IMAGE_MODEL, videoModel: PLATFORM_VIDEO_MODEL });
}

const schema = z.object({
  kind: z.enum(["image", "video", "voice", "music"]),
  prompt: z.string().min(1).max(5000),
  aspect: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  durationSec: z.number().min(1).max(300).default(5),
  imageUrl: z.string().max(15_000_000).optional(),
  model: z.string().max(200).optional(),
  credential: credentialRef.optional(),
});

export const POST = handle(async (req: Request) => {
  rateLimit(clientKey(req, "generate"), 60, 60_000);
  const b = await body(req, schema, 16 * 1024 * 1024);

  let cred: Credential;
  let model: string;
  if (b.credential) {
    cred = await resolveCredential(req, b.credential);
    if (!b.model?.trim()) throw new AppError("missing_model", "Pick a model for this provider in Settings → Models.");
    model = b.model.trim();
  } else {
    const key = process.env.FAL_KEY;
    if (!key) throw new AppError("no_provider", "No generation provider is configured. Connect your own in Settings → Models.", 501);
    if (b.kind !== "image" && b.kind !== "video") throw new AppError("no_provider", `Kinora credits don't cover ${b.kind} yet. Connect ElevenLabs or OpenAI in Settings → Models.`, 501);
    cred = { providerId: "fal", key };
    model = b.kind === "image" ? PLATFORM_IMAGE_MODEL : PLATFORM_VIDEO_MODEL;
  }

  const adapter = mediaAdapter(cred.providerId, b.kind);
  const image = b.kind === "video" ? await resolveInputImage(b.imageUrl, SITE_URL) : undefined;
  const prompt = b.kind === "voice" ? b.prompt : b.prompt.slice(0, 2000);
  const out = await adapter.generate(cred, { kind: b.kind, model, prompt, aspect: b.aspect, durationSec: b.durationSec, image, signal: req.signal });
  return Response.json({ url: out.url, model: out.model, providerId: cred.providerId, billedTo: b.credential ? "own" : "kinora" });
});
