/**
 * Provider catalog: every model provider a person can connect with their own
 * account (bring your own key). Pure data, shared by the browser and the server.
 *
 * Model ids change often, so the ids here are suggestions: people can type any
 * model id their account has access to, and providers with a model list API
 * fill in live suggestions after a successful test. Research and sources:
 * docs/PROVIDERS.md.
 */

export type Capability = "director" | "image" | "video" | "voice" | "music";

export const CAPABILITIES: { id: Capability; label: string; noun: string }[] = [
  { id: "director", label: "Director", noun: "chat and planning" },
  { id: "image", label: "Keyframes", noun: "images" },
  { id: "video", label: "Video", noun: "shots" },
  { id: "voice", label: "Voice", noun: "voiceover" },
  { id: "music", label: "Music", noun: "soundtrack" },
];

export interface ModelSuggestion {
  id: string;
  name: string;
}

export interface ProviderDef {
  id: string;
  name: string;
  /** available: connectable and wired to an adapter. planned: researched, adapter not built yet. */
  status: "available" | "planned";
  capabilities: Capability[];
  /** How a person connects: paste an API key, or sign in with the provider (OAuth). */
  auth: "api_key" | "oauth_or_key";
  keyLabel: string;
  keyPlaceholder: string;
  /** Where to create a key. */
  keyUrl: string;
  docsUrl: string;
  /** Base URL for OpenAI-compatible chat. Only `custom` lets the person change it. */
  baseUrl?: string;
  baseUrlEditable?: boolean;
  /** Director runs through the OpenAI-compatible chat protocol (everything but Anthropic). */
  chatProtocol?: "anthropic" | "openai";
  models: Partial<Record<Capability, ModelSuggestion[]>>;
  /** One line shown under the name. */
  blurb: string;
}

const P = (d: ProviderDef) => d;

export const PROVIDERS: ProviderDef[] = [
  // ───────── Aggregators: one key, many models ─────────
  P({
    id: "openrouter",
    name: "OpenRouter",
    status: "available",
    capabilities: ["director", "video"],
    auth: "oauth_or_key",
    keyLabel: "API key",
    keyPlaceholder: "sk-or-v1-…",
    keyUrl: "https://openrouter.ai/settings/keys",
    docsUrl: "https://openrouter.ai/docs/guides/overview/multimodal/video-generation",
    baseUrl: "https://openrouter.ai/api/v1",
    chatProtocol: "openai",
    models: {
      director: [
        { id: "anthropic/claude-opus-5.5", name: "Claude Opus 5.5" },
        { id: "openai/gpt-5", name: "GPT-5" },
        { id: "google/gemini-2.5-pro", name: "Gemini 2.5 Pro" },
      ],
      video: [
        { id: "alibaba/wan-3.0", name: "Wan 3.0" },
        { id: "google/veo-3.1", name: "Veo 3.1" },
        { id: "alibaba/wan-2.6", name: "Wan 2.6" },
      ],
    },
    blurb: "One account for hundreds of chat models and the major video models.",
  }),
  P({
    id: "fal",
    name: "fal",
    status: "available",
    capabilities: ["image", "video"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "key-id:key-secret",
    keyUrl: "https://fal.ai/dashboard/keys",
    docsUrl: "https://docs.fal.ai/model-apis/model-endpoints/queue",
    models: {
      image: [
        { id: "fal-ai/flux/dev", name: "FLUX.1 dev" },
        { id: "fal-ai/flux/schnell", name: "FLUX.1 schnell" },
        { id: "fal-ai/bytedance/seedream/v4/text-to-image", name: "Seedream 4" },
      ],
      video: [
        { id: "fal-ai/kling-video/v2.1/standard/image-to-video", name: "Kling 2.1 Standard" },
        { id: "fal-ai/kling-video/v2.1/master/image-to-video", name: "Kling 2.1 Master" },
        { id: "fal-ai/bytedance/seedance/v1/pro/image-to-video", name: "Seedance 1 Pro" },
        { id: "fal-ai/minimax/hailuo-02/standard/image-to-video", name: "Hailuo 02" },
      ],
    },
    blurb: "Fast hosted image and video models, including Kling, Seedance, Wan and FLUX.",
  }),
  P({
    id: "replicate",
    name: "Replicate",
    status: "available",
    capabilities: ["image", "video"],
    auth: "api_key",
    keyLabel: "API token",
    keyPlaceholder: "r8_…",
    keyUrl: "https://replicate.com/account/api-tokens",
    docsUrl: "https://replicate.com/docs/reference/http",
    models: {
      image: [
        { id: "black-forest-labs/flux-dev", name: "FLUX.1 dev" },
        { id: "black-forest-labs/flux-1.1-pro", name: "FLUX 1.1 pro" },
      ],
      video: [
        { id: "kwaivgi/kling-v2.1", name: "Kling 2.1" },
        { id: "minimax/hailuo-02", name: "Hailuo 02" },
        { id: "wan-video/wan-2.2-i2v-fast", name: "Wan 2.2 i2v fast" },
      ],
    },
    blurb: "The largest community catalog. Any public model id works.",
  }),

  // ───────── Model makers ─────────
  P({
    id: "anthropic",
    name: "Anthropic",
    status: "available",
    capabilities: ["director"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "sk-ant-…",
    keyUrl: "https://console.anthropic.com/settings/keys",
    docsUrl: "https://docs.anthropic.com/en/api/overview",
    chatProtocol: "anthropic",
    models: {
      director: [
        { id: "claude-opus-5-5", name: "Claude Opus 5.5" },
        { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5" },
        { id: "claude-haiku-5-5", name: "Claude Haiku 5.5" },
      ],
    },
    blurb: "Claude, the Director's default brain.",
  }),
  P({
    id: "openai",
    name: "OpenAI",
    status: "available",
    capabilities: ["director", "image", "voice"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "sk-…",
    keyUrl: "https://platform.openai.com/api-keys",
    docsUrl: "https://platform.openai.com/docs/api-reference",
    baseUrl: "https://api.openai.com/v1",
    chatProtocol: "openai",
    models: {
      director: [
        { id: "gpt-5", name: "GPT-5" },
        { id: "gpt-5-mini", name: "GPT-5 mini" },
      ],
      image: [{ id: "gpt-image-1", name: "GPT Image 1" }],
      voice: [{ id: "gpt-4o-mini-tts", name: "GPT-4o mini TTS" }],
    },
    blurb: "GPT models for the Director, GPT Image for keyframes, and TTS voices. Sora's API closed in September 2026.",
  }),
  P({
    id: "google",
    name: "Google Gemini API",
    status: "available",
    capabilities: ["director", "image", "video"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "AIza…",
    keyUrl: "https://aistudio.google.com/apikey",
    docsUrl: "https://ai.google.dev/gemini-api/docs/video",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    chatProtocol: "openai",
    models: {
      director: [
        { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro" },
        { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash" },
      ],
      image: [
        { id: "gemini-2.5-flash-image", name: "Nano Banana" },
        { id: "gemini-3-pro-image-preview", name: "Nano Banana Pro" },
      ],
      video: [{ id: "gemini-omni-1.2-flash", name: "Gemini Omni 1.2 Flash" }],
    },
    blurb: "Gemini for the Director, Nano Banana for keyframes, Gemini Omni for video (Veo 3.1 Preview shut down on 22 Oct 2026).",
  }),
  P({
    id: "runway",
    name: "Runway",
    status: "available",
    capabilities: ["image", "video"],
    auth: "api_key",
    keyLabel: "API secret",
    keyPlaceholder: "key_…",
    keyUrl: "https://dev.runwayml.com/",
    docsUrl: "https://docs.dev.runwayml.com/",
    models: {
      image: [{ id: "gen4_image", name: "Gen-4 Image" }],
      video: [
        { id: "gen4_turbo", name: "Gen-4 Turbo" },
        { id: "gen4.5", name: "Gen-4.5" },
      ],
    },
    blurb: "Gen-4 and Gen-4.5 through Runway's developer API. API credits are separate from Runway app credits.",
  }),
  P({
    id: "luma",
    name: "Luma AI",
    status: "available",
    capabilities: ["image", "video"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "luma-…",
    keyUrl: "https://lumalabs.ai/api/keys",
    docsUrl: "https://docs.lumalabs.ai/docs/api",
    models: {
      image: [{ id: "photon-1", name: "Photon" }],
      video: [
        { id: "ray-2", name: "Ray 2" },
        { id: "ray-flash-2", name: "Ray Flash 2" },
      ],
    },
    blurb: "Ray video and Photon images. Image-to-video needs a public keyframe URL.",
  }),
  P({
    id: "byteplus",
    name: "BytePlus ModelArk",
    status: "available",
    capabilities: ["image", "video"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "ModelArk API key",
    keyUrl: "https://console.byteplus.com/ark/region:ark+ap-southeast-1/apiKey",
    docsUrl: "https://docs.byteplus.com/en/docs/ModelArk/1159178",
    baseUrl: "https://ark.ap-southeast.bytepluses.com/api/v3",
    models: {
      image: [{ id: "seedream-4-0-250828", name: "Seedream 4.0" }],
      video: [
        { id: "dreamina-seedance-2-0", name: "Seedance 2.0" },
        { id: "seedance-1-0-pro-250528", name: "Seedance 1.0 Pro" },
      ],
    },
    blurb: "ByteDance's own API for Seedance and Seedream. Not offered in the US; needs a verified account.",
  }),
  P({
    id: "elevenlabs",
    name: "ElevenLabs",
    status: "available",
    capabilities: ["voice", "music"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "sk_…",
    keyUrl: "https://elevenlabs.io/app/settings/api-keys",
    docsUrl: "https://elevenlabs.io/docs/api-reference",
    models: {
      voice: [
        { id: "eleven_v3", name: "Eleven v3" },
        { id: "eleven_multilingual_v2", name: "Multilingual v2" },
      ],
      music: [{ id: "music_v1", name: "Eleven Music" }],
    },
    blurb: "Voiceover and music, billed to your ElevenLabs plan.",
  }),

  // ───────── OpenAI-compatible chat (Director only) ─────────
  P({
    id: "xai",
    name: "xAI",
    status: "available",
    capabilities: ["director"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "xai-…",
    keyUrl: "https://console.x.ai/",
    docsUrl: "https://docs.x.ai/docs/overview",
    baseUrl: "https://api.x.ai/v1",
    chatProtocol: "openai",
    models: { director: [{ id: "grok-4", name: "Grok 4" }] },
    blurb: "Grok for the Director. Grok Imagine video is on the roadmap.",
  }),
  P({
    id: "deepseek",
    name: "DeepSeek",
    status: "available",
    capabilities: ["director"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "sk-…",
    keyUrl: "https://platform.deepseek.com/api_keys",
    docsUrl: "https://api-docs.deepseek.com/",
    baseUrl: "https://api.deepseek.com/v1",
    chatProtocol: "openai",
    models: { director: [{ id: "deepseek-chat", name: "DeepSeek Chat" }] },
    blurb: "Low-cost chat models for the Director.",
  }),
  P({
    id: "mistral",
    name: "Mistral",
    status: "available",
    capabilities: ["director"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "Mistral API key",
    keyUrl: "https://console.mistral.ai/api-keys",
    docsUrl: "https://docs.mistral.ai/api/",
    baseUrl: "https://api.mistral.ai/v1",
    chatProtocol: "openai",
    models: { director: [{ id: "mistral-large-latest", name: "Mistral Large" }] },
    blurb: "European-hosted chat models for the Director.",
  }),
  P({
    id: "groq",
    name: "Groq",
    status: "available",
    capabilities: ["director"],
    auth: "api_key",
    keyLabel: "API key",
    keyPlaceholder: "gsk_…",
    keyUrl: "https://console.groq.com/keys",
    docsUrl: "https://console.groq.com/docs/openai",
    baseUrl: "https://api.groq.com/openai/v1",
    chatProtocol: "openai",
    models: { director: [{ id: "openai/gpt-oss-120b", name: "gpt-oss-120b" }] },
    blurb: "Very fast open-weight models for the Director.",
  }),
  P({
    id: "custom",
    name: "OpenAI-compatible server",
    status: "available",
    capabilities: ["director"],
    auth: "api_key",
    keyLabel: "API key (optional)",
    keyPlaceholder: "Leave blank if the server needs none",
    keyUrl: "https://ollama.com/blog/openai-compatibility",
    docsUrl: "https://platform.openai.com/docs/api-reference/chat",
    baseUrl: "https://",
    baseUrlEditable: true,
    chatProtocol: "openai",
    models: { director: [] },
    blurb: "Together, Fireworks, Azure OpenAI, vLLM, LM Studio or Ollama: anything that speaks /chat/completions with tools.",
  }),

  // ───────── Researched, adapter not built yet (docs/PROVIDERS.md §5) ─────────
  ...(
    [
      ["kling", "Kling AI (direct)", ["image", "video"], "https://app.klingai.com/global/dev", "Kling 3.0 / 4.0 on Kuaishou's prepaid resource packs. Use Kling through fal or Replicate today."],
      ["minimax", "MiniMax", ["video", "voice", "music"], "https://platform.minimax.io/", "Hailuo video, Speech and Music."],
      ["alibaba", "Alibaba Model Studio", ["image", "video"], "https://www.alibabacloud.com/en/product/modelstudio", "Wan video direct from Alibaba. Use Wan through OpenRouter, fal or Replicate today."],
      ["xai-video", "xAI Grok Imagine", ["image", "video"], "https://docs.x.ai/docs/models/grok-imagine-video", "Grok Imagine Video 1.5 (from $0.02/s on the Lite tier)."],
      ["lightricks", "LTX (Lightricks)", ["video"], "https://ltx.studio/", "LTX-2 API, or self-host the open weights."],
      ["wavespeed", "WaveSpeedAI", ["image", "video"], "https://wavespeed.ai/", "Aggregator with Kling, Seedance, Wan, Hailuo."],
      ["runware", "Runware", ["image", "video"], "https://runware.ai/", "Low-cost aggregator with a task-array API."],
      ["vertex", "Google Vertex AI", ["director", "image", "video"], "https://cloud.google.com/vertex-ai", "Needs Google Cloud service-account auth, not an API key."],
      ["bedrock", "Amazon Bedrock", ["director", "image", "video"], "https://aws.amazon.com/bedrock/", "Needs AWS IAM credentials, not an API key."],
    ] as [string, string, Capability[], string, string][]
  ).map(
    ([id, name, capabilities, docsUrl, blurb]): ProviderDef => ({
      id,
      name,
      status: "planned",
      capabilities,
      auth: "api_key",
      keyLabel: "API key",
      keyPlaceholder: "",
      keyUrl: docsUrl,
      docsUrl,
      models: {},
      blurb,
    }),
  ),
];

const BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));

export function getProvider(id: string): ProviderDef | undefined {
  return BY_ID.get(id);
}

export function connectableProviders(cap?: Capability): ProviderDef[] {
  return PROVIDERS.filter((p) => p.status === "available" && (!cap || p.capabilities.includes(cap)));
}

export function defaultModel(providerId: string, cap: Capability): string {
  return getProvider(providerId)?.models[cap]?.[0]?.id ?? "";
}

/** Generation kinds that can be billed to a person's own account. */
export type ByokKind = Exclude<Capability, "director">;
export const BYOK_KINDS: ByokKind[] = ["image", "video", "voice", "music"];

/** What the browser tells the server about a spend routed to a person's own account. */
export interface ByokRoute {
  /** A saved connection (signed in), or "local" for a key that lives in this browser. */
  connectionId: string;
  providerId: string;
  model: string;
}
