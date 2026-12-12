/** fal, Replicate and OpenRouter: one key, many models. */
import { AppError } from "../../errors";
import { imageRef, ingestUrl } from "../../media";
import { bearer, call, failed, poll, snapDuration, type Credential, type MediaAdapter, type MediaJob, type TestResult } from "../http";

/* ───────────── fal (queue API) ───────────── */

const FAL_SIZE = { "16:9": "landscape_16_9", "9:16": "portrait_16_9", "1:1": "square_hd" } as const;

export const fal: MediaAdapter = {
  async generate(cred: Credential, job: MediaJob) {
    const headers = { Authorization: `Key ${cred.key}`, "Content-Type": "application/json" };
    const image = imageRef(job.image);
    const input =
      job.kind === "image"
        ? { prompt: job.prompt, image_size: FAL_SIZE[job.aspect], aspect_ratio: job.aspect, num_images: 1 }
        : { prompt: job.prompt, ...(image ? { image_url: image } : {}), duration: String(snapDuration(job.durationSec, [5, 10])), aspect_ratio: job.aspect };
    const submit = await call<{ status_url: string; response_url: string }>("fal", `https://queue.fal.run/${job.model}`, { method: "POST", headers, body: JSON.stringify(input), signal: job.signal });
    if (!submit.status_url?.startsWith("https://queue.fal.run/") || !submit.response_url?.startsWith("https://queue.fal.run/")) throw failed("fal", "unexpected queue URL");
    await poll(
      async () => {
        const s = await call<{ status?: string; error?: string }>("fal", submit.status_url, { headers, signal: job.signal });
        if (s.status === "COMPLETED") return true;
        if (s.status === "FAILED" || s.status === "ERROR") throw failed("fal", s.error);
        return undefined;
      },
      { intervalMs: job.kind === "image" ? 1000 : 3000, signal: job.signal, providerId: "fal" },
    );
    const out = await call<{ images?: { url: string }[]; image?: { url: string }; video?: { url: string } }>("fal", submit.response_url, { headers, signal: job.signal });
    const url = job.kind === "image" ? (out.images?.[0]?.url ?? out.image?.url) : out.video?.url;
    if (!url) throw failed("fal", "no media in the response");
    return { url: await ingestUrl(url, undefined, job.kind === "image" ? "image/png" : "video/mp4"), model: job.model };
  },
};

export async function testFal(cred: Credential): Promise<TestResult> {
  // fal has no "who am I" endpoint; asking for a request that does not exist tells a bad key (401/403) from a good one.
  const res = await fetch("https://queue.fal.run/fal-ai/flux/dev/requests/00000000-0000-4000-8000-000000000000/status", { headers: { Authorization: `Key ${cred.key}` } });
  if (res.status === 401 || res.status === 403) return { ok: false, message: "fal rejected this key." };
  return { ok: true, message: "Key accepted. Usage is billed to your fal account." };
}

/* ───────────── Replicate (predictions API) ───────────── */

interface Prediction {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: unknown;
  error?: string;
  urls: { get: string };
}

const firstUrl = (out: unknown): string | undefined =>
  typeof out === "string" ? out : Array.isArray(out) ? firstUrl(out[0]) : out && typeof out === "object" && "url" in out ? String((out as { url: unknown }).url) : undefined;

export const replicate: MediaAdapter = {
  async generate(cred, job) {
    const headers = bearer(cred.key);
    const image = imageRef(job.image);
    const input =
      job.kind === "image"
        ? { prompt: job.prompt, aspect_ratio: job.aspect, num_outputs: 1 }
        : { prompt: job.prompt, ...(image ? { start_image: image, image, first_frame_image: image } : {}), duration: snapDuration(job.durationSec, [5, 10]), aspect_ratio: job.aspect };
    const [ref, version] = job.model.split(":");
    if (!/^[\w.-]+\/[\w.-]+$/.test(ref)) throw new AppError("invalid_model", "Replicate model ids look like owner/name or owner/name:version.");
    const url = version ? "https://api.replicate.com/v1/predictions" : `https://api.replicate.com/v1/models/${ref}/predictions`;
    const created = await call<Prediction>("replicate", url, { method: "POST", headers, body: JSON.stringify(version ? { version, input } : { input }), signal: job.signal });
    if (!created.urls?.get?.startsWith("https://api.replicate.com/")) throw failed("replicate", "unexpected prediction URL");
    const done = await poll(
      async () => {
        const p = await call<Prediction>("replicate", created.urls.get, { headers, signal: job.signal });
        if (p.status === "succeeded") return p;
        if (p.status === "failed" || p.status === "canceled") throw failed("replicate", p.error ?? p.status);
        return undefined;
      },
      { intervalMs: job.kind === "image" ? 1500 : 4000, signal: job.signal, providerId: "replicate" },
    );
    const out = firstUrl(done.output);
    if (!out) throw failed("replicate", "no media in the response");
    return { url: await ingestUrl(out, undefined, job.kind === "image" ? "image/png" : "video/mp4"), model: job.model };
  },
};

export async function testReplicate(cred: Credential): Promise<TestResult> {
  const me = await call<{ username?: string }>("replicate", "https://api.replicate.com/v1/account", { headers: bearer(cred.key) });
  return { ok: true, message: `Connected as ${me.username ?? "your Replicate account"}.` };
}

/* ───────────── OpenRouter (video jobs; chat goes through the OpenAI-compatible Director) ───────────── */

const OR = "https://openrouter.ai/api/v1";

interface OrJob {
  id: string;
  polling_url?: string;
  status: "pending" | "in_progress" | "completed" | "failed" | "cancelled" | "expired";
  urls?: string[];
  unsigned_urls?: string[];
  error?: string | { message?: string };
}

export const openrouter: MediaAdapter = {
  async generate(cred, job) {
    if (job.kind !== "video") throw new AppError("unsupported", "Kinora uses OpenRouter for video and the Director only.");
    const headers = bearer(cred.key);
    const image = imageRef(job.image);
    const body = {
      model: job.model,
      prompt: job.prompt,
      duration: Math.max(3, Math.min(10, Math.round(job.durationSec))),
      aspect_ratio: job.aspect,
      resolution: "720p",
      ...(image ? { frame_images: [{ type: "image_url", image_url: { url: image }, frame_type: "first_frame" }] } : {}),
    };
    const created = await call<OrJob>("openrouter", `${OR}/videos`, { method: "POST", headers: { ...headers, "X-Title": "Kinora" }, body: JSON.stringify(body), signal: job.signal });
    const pollUrl = created.polling_url?.startsWith(`${OR}/videos/`) ? created.polling_url : `${OR}/videos/${encodeURIComponent(created.id)}`;
    const done = await poll(
      async () => {
        const j = await call<OrJob>("openrouter", pollUrl, { headers, signal: job.signal });
        if (j.status === "completed") return j;
        if (j.status === "failed" || j.status === "cancelled" || j.status === "expired") throw failed("openrouter", typeof j.error === "string" ? j.error : (j.error?.message ?? j.status));
        return undefined;
      },
      { intervalMs: 8000, signal: job.signal, providerId: "openrouter" },
    );
    // Signed URLs need no key; unsigned ones need the bearer header. Only follow OpenRouter's own host with the key.
    if (done.urls?.[0]) return { url: await ingestUrl(done.urls[0]), model: job.model };
    const unsigned = done.unsigned_urls?.[0];
    if (!unsigned || !unsigned.startsWith("https://openrouter.ai/")) throw failed("openrouter", "no video in the response");
    return { url: await ingestUrl(unsigned, { Authorization: `Bearer ${cred.key}` }), model: job.model };
  },
};

export async function testOpenRouter(cred: Credential): Promise<TestResult> {
  const headers = bearer(cred.key);
  const key = await call<{ data?: { label?: string; limit_remaining?: number | null } }>("openrouter", `${OR}/key`, { headers });
  const credits = await call<{ data?: { total_credits?: number; total_usage?: number } }>("openrouter", `${OR}/credits`, { headers }).catch(() => null);
  const left = credits?.data ? (credits.data.total_credits ?? 0) - (credits.data.total_usage ?? 0) : null;
  const [chat, video] = await Promise.all([
    call<{ data?: { id: string }[] }>("openrouter", `${OR}/models`, { headers }).catch(() => null),
    call<{ data?: { id: string }[] }>("openrouter", `${OR}/videos/models`, { headers }).catch(() => null),
  ]);
  return {
    ok: true,
    message: "Connected to your OpenRouter account.",
    balance: left !== null ? `$${left.toFixed(2)} left` : key.data?.limit_remaining != null ? `$${key.data.limit_remaining.toFixed(2)} left on this key` : undefined,
    models: { director: chat?.data?.map((m) => m.id).slice(0, 400), video: video?.data?.map((m) => m.id) },
  };
}
