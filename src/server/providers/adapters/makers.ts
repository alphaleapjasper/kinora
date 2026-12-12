/** First-party model APIs: Google Gemini, Runway, Luma, BytePlus ModelArk. */
import { AppError } from "../../errors";
import { imageRef, ingestUrl, saveMedia } from "../../media";
import { bearer, call, failed, poll, snapDuration, type Credential, type MediaAdapter, type TestResult } from "../http";

/* ───────────── Google Gemini API ───────────── */

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const gHeaders = (key: string) => ({ "x-goog-api-key": key, "Content-Type": "application/json" });

interface Interaction {
  id?: string;
  status?: string;
  steps?: { type?: string; content?: { type?: string; data?: string; uri?: string; mime_type?: string }[] }[];
  error?: { message?: string };
}

function interactionVideo(i: Interaction) {
  for (const step of i.steps ?? []) for (const c of step.content ?? []) if (c.type === "video" && (c.data || c.uri)) return c;
  return undefined;
}

export const google: MediaAdapter = {
  async generate(cred, job) {
    const headers = gHeaders(cred.key);
    if (job.kind === "image") {
      const out = await call<{ candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[] }>(
        "google",
        `${GEMINI}/models/${encodeURIComponent(job.model)}:generateContent`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ contents: [{ parts: [{ text: job.prompt }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: job.aspect } } }),
          signal: job.signal,
        },
      );
      const img = out.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
      if (!img) throw failed("google", "no image in the response (the prompt may have been declined)");
      return { url: await saveMedia(Buffer.from(img.data, "base64"), img.mimeType), model: job.model };
    }
    if (job.kind !== "video") throw new AppError("unsupported", "Use the Gemini API for the Director, keyframes or video.");
    // Gemini Omni (Interactions API). The keyframe goes in as an inline image before the text.
    const frame = job.image?.dataUrl?.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    const input = frame ? [{ type: "image", data: frame[2], mime_type: frame[1] }, { type: "text", text: job.prompt }] : job.prompt;
    const duration = `${Math.max(3, Math.min(15, Math.round(job.durationSec)))}s`;
    let result = await call<Interaction>("google", `${GEMINI}/interactions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: job.model, input, response_format: { type: "video", aspect_ratio: job.aspect === "9:16" ? "9:16" : "16:9", resolution: "720p", duration } }),
      signal: job.signal,
    });
    if (!interactionVideo(result) && result.id && result.status !== "completed" && result.status !== "failed") {
      const id = encodeURIComponent(result.id);
      result = await poll(
        async () => {
          const r = await call<Interaction>("google", `${GEMINI}/interactions/${id}`, { headers, signal: job.signal });
          if (r.status === "failed") throw failed("google", r.error?.message);
          return interactionVideo(r) ? r : undefined;
        },
        { intervalMs: 5000, signal: job.signal, providerId: "google" },
      );
    }
    const video = interactionVideo(result);
    if (!video) throw failed("google", result.error?.message ?? "no video in the response");
    if (video.data) return { url: await saveMedia(Buffer.from(video.data, "base64"), video.mime_type ?? "video/mp4"), model: job.model };
    if (!video.uri!.startsWith("https://generativelanguage.googleapis.com/")) throw failed("google", "unexpected video location");
    return { url: await ingestUrl(video.uri!, { "x-goog-api-key": cred.key }), model: job.model };
  },
};

export async function testGoogle(cred: Credential): Promise<TestResult> {
  const out = await call<{ models?: { name: string; supportedGenerationMethods?: string[] }[] }>("google", `${GEMINI}/models?pageSize=1000`, { headers: gHeaders(cred.key) });
  const ids = (out.models ?? []).map((m) => ({ id: m.name.replace(/^models\//, ""), methods: m.supportedGenerationMethods ?? [] }));
  return {
    ok: true,
    message: "Key accepted. Usage is billed to your Google Cloud project.",
    models: {
      director: ids.filter((m) => m.id.startsWith("gemini") && !/image|tts|embedding|omni/.test(m.id) && m.methods.includes("generateContent")).map((m) => m.id),
      image: ids.filter((m) => /image/.test(m.id)).map((m) => m.id),
      video: ids.filter((m) => /omni|veo/.test(m.id)).map((m) => m.id),
    },
  };
}

/* ───────────── Runway ───────────── */

const RUNWAY = "https://api.dev.runwayml.com/v1";
const rHeaders = (key: string) => ({ ...bearer(key), "X-Runway-Version": "2024-11-06" });
const RUNWAY_RATIO = { "16:9": "1280:720", "9:16": "720:1280", "1:1": "960:960" } as const;
const RUNWAY_IMAGE_RATIO = { "16:9": "1920:1080", "9:16": "1080:1920", "1:1": "1024:1024" } as const;

interface RunwayTask {
  id: string;
  status: "PENDING" | "THROTTLED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  output?: string[];
  failure?: string;
}

export const runway: MediaAdapter = {
  async generate(cred, job) {
    const headers = rHeaders(cred.key);
    const image = imageRef(job.image);
    let path: string;
    let body: Record<string, unknown>;
    if (job.kind === "image") {
      path = "text_to_image";
      body = { model: job.model, promptText: job.prompt.slice(0, 1000), ratio: RUNWAY_IMAGE_RATIO[job.aspect] };
    } else {
      path = image ? "image_to_video" : "text_to_video";
      body = { model: job.model, promptText: job.prompt.slice(0, 1000), ratio: RUNWAY_RATIO[job.aspect], duration: snapDuration(job.durationSec, [5, 10]), ...(image ? { promptImage: image } : {}) };
    }
    const task = await call<{ id: string }>("runway", `${RUNWAY}/${path}`, { method: "POST", headers, body: JSON.stringify(body), signal: job.signal });
    const done = await poll(
      async () => {
        const t = await call<RunwayTask>("runway", `${RUNWAY}/tasks/${encodeURIComponent(task.id)}`, { headers, signal: job.signal });
        if (t.status === "SUCCEEDED") return t;
        if (t.status === "FAILED" || t.status === "CANCELLED") throw failed("runway", t.failure ?? t.status);
        return undefined;
      },
      { intervalMs: job.kind === "image" ? 2000 : 5000, signal: job.signal, providerId: "runway" },
    );
    if (!done.output?.[0]) throw failed("runway", "no media in the response");
    return { url: await ingestUrl(done.output[0], undefined, job.kind === "image" ? "image/png" : "video/mp4"), model: job.model };
  },
};

export async function testRunway(cred: Credential): Promise<TestResult> {
  const org = await call<{ creditBalance?: number }>("runway", `${RUNWAY}/organization`, { headers: rHeaders(cred.key) });
  return { ok: true, message: "Connected to your Runway developer account.", balance: typeof org.creditBalance === "number" ? `${org.creditBalance.toLocaleString()} API credits` : undefined };
}

/* ───────────── Luma ───────────── */

const LUMA = "https://api.lumalabs.ai/dream-machine/v1";

interface LumaGen {
  id: string;
  state: "queued" | "dreaming" | "completed" | "failed";
  failure_reason?: string;
  assets?: { video?: string; image?: string };
}

export const luma: MediaAdapter = {
  async generate(cred, job) {
    const headers = bearer(cred.key);
    let path = "generations";
    let body: Record<string, unknown>;
    if (job.kind === "image") {
      path = "generations/image";
      body = { prompt: job.prompt, model: job.model, aspect_ratio: job.aspect };
    } else {
      if (job.image && !job.image.publicUrl)
        throw new AppError("needs_public_url", "Luma fetches keyframes from a public URL. Set NEXT_PUBLIC_SITE_URL to this site's public address, or use another video provider.", 422);
      body = {
        prompt: job.prompt,
        model: job.model,
        aspect_ratio: job.aspect,
        duration: job.durationSec > 6 ? "9s" : "5s",
        resolution: "720p",
        ...(job.image?.publicUrl ? { keyframes: { frame0: { type: "image", url: job.image.publicUrl } } } : {}),
      };
    }
    const gen = await call<LumaGen>("luma", `${LUMA}/${path}`, { method: "POST", headers, body: JSON.stringify(body), signal: job.signal });
    const done = await poll(
      async () => {
        const g = await call<LumaGen>("luma", `${LUMA}/generations/${encodeURIComponent(gen.id)}`, { headers, signal: job.signal });
        if (g.state === "completed") return g;
        if (g.state === "failed") throw failed("luma", g.failure_reason);
        return undefined;
      },
      { intervalMs: job.kind === "image" ? 2000 : 5000, signal: job.signal, providerId: "luma" },
    );
    const url = job.kind === "image" ? done.assets?.image : done.assets?.video;
    if (!url) throw failed("luma", "no media in the response");
    return { url: await ingestUrl(url, undefined, job.kind === "image" ? "image/jpeg" : "video/mp4"), model: job.model };
  },
};

export async function testLuma(cred: Credential): Promise<TestResult> {
  await call("luma", `${LUMA}/generations?limit=1`, { headers: bearer(cred.key) });
  return { ok: true, message: "Key accepted. Usage is billed to your Luma account." };
}

/* ───────────── BytePlus ModelArk (Seedance, Seedream) ───────────── */

const ARK = "https://ark.ap-southeast.bytepluses.com/api/v3";
const ARK_SIZE = { "16:9": "2048x1152", "9:16": "1152x2048", "1:1": "2048x2048" } as const;

interface ArkTask {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  content?: { video_url?: string };
  error?: { message?: string };
}

export const byteplus: MediaAdapter = {
  async generate(cred, job) {
    const headers = bearer(cred.key);
    if (job.kind === "image") {
      const out = await call<{ data?: { url?: string }[] }>("byteplus", `${ARK}/images/generations`, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: job.model, prompt: job.prompt, size: ARK_SIZE[job.aspect], response_format: "url", watermark: false }),
        signal: job.signal,
      });
      const url = out.data?.[0]?.url;
      if (!url) throw failed("byteplus", "no image in the response");
      return { url: await ingestUrl(url, undefined, "image/jpeg"), model: job.model };
    }
    const image = imageRef(job.image);
    const duration = snapDuration(job.durationSec, [5, 10]);
    const content = [{ type: "text", text: `${job.prompt} --ratio ${job.aspect} --duration ${duration} --resolution 720p` }, ...(image ? [{ type: "image_url", image_url: { url: image } }] : [])];
    const task = await call<{ id: string }>("byteplus", `${ARK}/contents/generations/tasks`, { method: "POST", headers, body: JSON.stringify({ model: job.model, content }), signal: job.signal });
    const done = await poll(
      async () => {
        const t = await call<ArkTask>("byteplus", `${ARK}/contents/generations/tasks/${encodeURIComponent(task.id)}`, { headers, signal: job.signal });
        if (t.status === "succeeded") return t;
        if (t.status === "failed" || t.status === "cancelled") throw failed("byteplus", t.error?.message ?? t.status);
        return undefined;
      },
      { intervalMs: 5000, signal: job.signal, providerId: "byteplus" },
    );
    if (!done.content?.video_url) throw failed("byteplus", "no video in the response");
    return { url: await ingestUrl(done.content.video_url), model: job.model };
  },
};

export async function testBytePlus(cred: Credential): Promise<TestResult> {
  await call("byteplus", `${ARK}/contents/generations/tasks?page_size=1`, { headers: bearer(cred.key) });
  return { ok: true, message: "Key accepted. Usage is billed to your BytePlus account." };
}
