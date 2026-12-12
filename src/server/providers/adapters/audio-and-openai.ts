/** OpenAI (images, speech) and ElevenLabs (voice, music). Both return bytes, which go to the media store. */
import { AppError } from "../../errors";
import { saveMedia } from "../../media";
import { bearer, call, providerError, type Credential, type MediaAdapter, type MediaJob, type TestResult } from "../http";

async function bytes(providerId: string, url: string, init: RequestInit & { signal: AbortSignal }): Promise<{ data: Uint8Array; type: string }> {
  const res = await fetch(url, { ...init, redirect: "error" });
  if (!res.ok) throw await providerError(providerId, res);
  return { data: new Uint8Array(await res.arrayBuffer()), type: res.headers.get("content-type")?.split(";")[0] || "audio/mpeg" };
}

/* ───────────── OpenAI ───────────── */

const OPENAI = "https://api.openai.com/v1";
const OPENAI_SIZE = { "16:9": "1536x1024", "9:16": "1024x1536", "1:1": "1024x1024" } as const;

export const openai: MediaAdapter = {
  async generate(cred: Credential, job: MediaJob) {
    if (job.kind === "image") {
      const out = await call<{ data?: { b64_json?: string; url?: string }[] }>("openai", `${OPENAI}/images/generations`, {
        method: "POST",
        headers: bearer(cred.key),
        body: JSON.stringify({ model: job.model, prompt: job.prompt.slice(0, 4000), size: OPENAI_SIZE[job.aspect], n: 1, output_format: "jpeg", output_compression: 85 }),
        signal: job.signal,
      });
      const b64 = out.data?.[0]?.b64_json;
      if (!b64) throw new AppError("provider_failed", "OpenAI returned no image.", 502);
      return { url: await saveMedia(Buffer.from(b64, "base64"), "image/jpeg"), model: job.model };
    }
    if (job.kind === "voice") {
      const audio = await bytes("openai", `${OPENAI}/audio/speech`, {
        method: "POST",
        headers: bearer(cred.key),
        body: JSON.stringify({ model: job.model, voice: "alloy", input: job.prompt.slice(0, 4000), response_format: "mp3" }),
        signal: job.signal,
      });
      return { url: await saveMedia(audio.data, "audio/mpeg"), model: job.model };
    }
    throw new AppError("unsupported", "Kinora uses OpenAI for the Director, keyframes and voice.");
  },
};

export async function testOpenAI(cred: Credential): Promise<TestResult> {
  const out = await call<{ data?: { id: string }[] }>("openai", `${OPENAI}/models`, { headers: bearer(cred.key) });
  const ids = (out.data ?? []).map((m) => m.id);
  return {
    ok: true,
    message: "Key accepted. Usage is billed to your OpenAI organization.",
    models: {
      director: ids.filter((id) => /^(gpt|o\d|chatgpt)/.test(id) && !/image|tts|audio|realtime|transcribe|search/.test(id)).sort(),
      image: ids.filter((id) => /image/.test(id)),
      voice: ids.filter((id) => /tts/.test(id)),
    },
  };
}

/* ───────────── ElevenLabs ───────────── */

const ELEVEN = "https://api.elevenlabs.io/v1";
/** A premade voice every account has; per-character voices are a follow-up. */
const DEFAULT_VOICE = process.env.KINORA_ELEVENLABS_VOICE ?? "JBFqnCBsd6RMkjVDRZzb";

export const elevenlabs: MediaAdapter = {
  async generate(cred, job) {
    const headers = { "xi-api-key": cred.key, "Content-Type": "application/json" };
    if (job.kind === "voice") {
      const audio = await bytes("elevenlabs", `${ELEVEN}/text-to-speech/${encodeURIComponent(DEFAULT_VOICE)}?output_format=mp3_44100_128`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: job.prompt.slice(0, 5000), model_id: job.model }),
        signal: job.signal,
      });
      return { url: await saveMedia(audio.data, "audio/mpeg"), model: job.model };
    }
    if (job.kind === "music") {
      const ms = Math.max(10_000, Math.min(300_000, Math.round(job.durationSec * 1000)));
      const audio = await bytes("elevenlabs", `${ELEVEN}/music?output_format=mp3_44100_128`, {
        method: "POST",
        headers,
        body: JSON.stringify({ prompt: job.prompt.slice(0, 2000), music_length_ms: ms, model_id: job.model }),
        signal: job.signal,
      });
      return { url: await saveMedia(audio.data, "audio/mpeg"), model: job.model };
    }
    throw new AppError("unsupported", "Kinora uses ElevenLabs for voice and music.");
  },
};

export async function testElevenLabs(cred: Credential): Promise<TestResult> {
  const sub = await call<{ character_count?: number; character_limit?: number; tier?: string }>("elevenlabs", `${ELEVEN}/user/subscription`, { headers: { "xi-api-key": cred.key } });
  const left = typeof sub.character_limit === "number" && typeof sub.character_count === "number" ? sub.character_limit - sub.character_count : null;
  return { ok: true, message: `Connected${sub.tier ? ` (${sub.tier} plan)` : ""}.`, balance: left !== null ? `${left.toLocaleString()} characters left` : undefined };
}
