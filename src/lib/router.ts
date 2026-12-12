import type { Scene, Tier, AssetKind, Project } from "./types";
import { getStyle } from "./styles";

/**
 * Model registry + router. In production this registry lives in Postgres and is
 * refreshed from live health data (see TECHNICAL_DESIGN.md §8). Strengths and
 * prices are illustrative and must be re-benchmarked; leaderboards move monthly.
 */
export interface ModelEntry {
  id: string;
  name: string;
  vendor: string;
  kind: "image" | "video" | "voice" | "music";
  tiers: Tier[];
  strengths: { realism: number; motion: number; dialogue: number; stylized: number; consistency: number };
  nativeAudio?: boolean;
  /** credits per image, per second of video, per scene of voice, per track of music */
  price: number;
  latencySec: number;
  failureRate: number;
}

export const MODEL_REGISTRY: ModelEntry[] = [
  // Image / keyframes
  { id: "flux-2-fast", name: "FLUX.2 Fast", vendor: "Black Forest Labs", kind: "image", tiers: ["draft"], strengths: { realism: 0.7, motion: 0, dialogue: 0, stylized: 0.75, consistency: 0.6 }, price: 2, latencySec: 3, failureRate: 0.01 },
  { id: "seedream-5-pro", name: "Seedream 5.0 Pro", vendor: "ByteDance", kind: "image", tiers: ["balanced", "cinematic"], strengths: { realism: 0.85, motion: 0, dialogue: 0, stylized: 0.8, consistency: 0.92 }, price: 4, latencySec: 8, failureRate: 0.02 },
  { id: "nano-banana-pro", name: "Nano Banana Pro", vendor: "Google", kind: "image", tiers: ["balanced", "cinematic"], strengths: { realism: 0.9, motion: 0, dialogue: 0, stylized: 0.78, consistency: 0.88 }, price: 6, latencySec: 10, failureRate: 0.02 },
  // Video
  { id: "ltx-2", name: "LTX-2 (self-hosted)", vendor: "Lightricks", kind: "video", tiers: ["draft"], strengths: { realism: 0.62, motion: 0.6, dialogue: 0.55, stylized: 0.7, consistency: 0.6 }, nativeAudio: true, price: 3, latencySec: 25, failureRate: 0.03 },
  { id: "wan-2.5", name: "Wan 2.5", vendor: "Alibaba", kind: "video", tiers: ["draft", "balanced"], strengths: { realism: 0.7, motion: 0.7, dialogue: 0.4, stylized: 0.75, consistency: 0.65 }, price: 5, latencySec: 40, failureRate: 0.04 },
  { id: "kling-3", name: "Kling 3.0", vendor: "Kuaishou", kind: "video", tiers: ["balanced", "cinematic"], strengths: { realism: 0.85, motion: 0.92, dialogue: 0.7, stylized: 0.8, consistency: 0.85 }, price: 10, latencySec: 60, failureRate: 0.03 },
  { id: "seedance-2", name: "Seedance 2.0", vendor: "ByteDance", kind: "video", tiers: ["balanced", "cinematic"], strengths: { realism: 0.88, motion: 0.85, dialogue: 0.92, stylized: 0.82, consistency: 0.84 }, nativeAudio: true, price: 12, latencySec: 55, failureRate: 0.03 },
  // Gemini Omni Flash replaced Veo 3.1 Preview in the Gemini API on 22 Oct 2026 (docs/PROVIDERS.md).
  { id: "gemini-omni-flash", name: "Gemini Omni Flash", vendor: "Google", kind: "video", tiers: ["cinematic"], strengths: { realism: 0.93, motion: 0.87, dialogue: 0.9, stylized: 0.76, consistency: 0.86 }, nativeAudio: true, price: 25, latencySec: 75, failureRate: 0.02 },
  // Audio
  { id: "gemini-flash-tts", name: "Gemini 3.1 Flash TTS", vendor: "Google", kind: "voice", tiers: ["draft", "balanced"], strengths: { realism: 0.85, motion: 0, dialogue: 0.85, stylized: 0, consistency: 0.9 }, price: 1, latencySec: 3, failureRate: 0.005 },
  { id: "eleven-v3", name: "Eleven v3", vendor: "ElevenLabs", kind: "voice", tiers: ["balanced", "cinematic"], strengths: { realism: 0.95, motion: 0, dialogue: 0.95, stylized: 0, consistency: 0.92 }, price: 2, latencySec: 4, failureRate: 0.005 },
  { id: "eleven-music-v2", name: "Eleven Music v2", vendor: "ElevenLabs", kind: "music", tiers: ["draft", "balanced", "cinematic"], strengths: { realism: 0.9, motion: 0, dialogue: 0, stylized: 0.9, consistency: 0.9 }, price: 10, latencySec: 20, failureRate: 0.01 },
  // Second music route so music survives one provider failing (FR-GEN-004).
  { id: "lyria-2", name: "Lyria 2", vendor: "Google", kind: "music", tiers: ["draft", "balanced", "cinematic"], strengths: { realism: 0.85, motion: 0, dialogue: 0, stylized: 0.85, consistency: 0.85 }, price: 6, latencySec: 30, failureRate: 0.02 },
];

/**
 * Retired models are removed from routing (FR-GEN-028, TR-GW-010). Projects that
 * used them keep their outputs: assets store the model name, not a live route.
 */
export const RETIRED_MODELS: { id: string; name: string; vendor: string; retiredOn: string; reason: string }[] = [
  { id: "sora-2", name: "Sora 2", vendor: "OpenAI", retiredOn: "2026-09-24", reason: "OpenAI discontinued the Sora API" },
  { id: "veo-3.1", name: "Veo 3.1", vendor: "Google", retiredOn: "2026-10-22", reason: "Google shut down the Veo 3.1 Preview models in the Gemini API; Gemini Omni Flash replaces them" },
];

const TIER_WEIGHTS: Record<Tier, { price: number; latency: number }> = {
  draft: { price: 0.08, latency: 0.004 },
  balanced: { price: 0.025, latency: 0.002 },
  cinematic: { price: 0.004, latency: 0.0005 },
};

export interface ShotNeeds {
  dialogue: number;
  motion: number;
  stylized: number;
  realism: number;
  consistency: number;
}

export function shotNeeds(scene: Scene, project: Project): ShotNeeds {
  const text = `${scene.visual} ${scene.narration}`.toLowerCase();
  const hasDialogue = /^[A-Z][A-Za-z ]{1,20}:/m.test(scene.narration) || /(says|talks|speaks|asks|whispers|shouts)/.test(text);
  const action = /(run|chase|jump|fight|fly|dance|race|crash|explode|spin|falls?|leap)/.test(text) || ["tracking", "handheld", "orbit"].includes(scene.camera);
  const style = getStyle(project.bible.style.preset);
  const stylized = ["anime", "3d-animation", "claymation", "watercolor", "flat-2d"].includes(style.id);
  return {
    dialogue: hasDialogue ? 1 : 0.2,
    motion: action ? 1 : 0.4,
    stylized: stylized ? 1 : 0.3,
    realism: stylized ? 0.3 : 1,
    consistency: scene.characterIds.length > 0 ? 1 : 0.4,
  };
}

export function routeModel(kind: "image" | "video" | "voice" | "music", tier: Tier, needs?: ShotNeeds): ModelEntry {
  const candidates = MODEL_REGISTRY.filter((m) => m.kind === kind && m.tiers.includes(tier));
  const pool = candidates.length ? candidates : MODEL_REGISTRY.filter((m) => m.kind === kind);
  const w = TIER_WEIGHTS[tier];
  const n = needs ?? { dialogue: 0.5, motion: 0.5, stylized: 0.5, realism: 0.5, consistency: 0.5 };
  let best = pool[0];
  let bestScore = -Infinity;
  for (const m of pool) {
    const fit =
      m.strengths.dialogue * n.dialogue +
      m.strengths.motion * n.motion +
      m.strengths.stylized * n.stylized +
      m.strengths.realism * n.realism +
      m.strengths.consistency * n.consistency;
    const score = fit - w.price * m.price - w.latency * m.latencySec - 2 * m.failureRate;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function fallbackModel(model: ModelEntry): ModelEntry | undefined {
  return MODEL_REGISTRY.filter((m) => m.kind === model.kind && m.id !== model.id).sort((a, b) => a.failureRate - b.failureRate)[0];
}

export function modelFor(kind: AssetKind | "voice" | "music", scene: Scene, project: Project): ModelEntry {
  const k = kind === "audio" ? "voice" : kind;
  return routeModel(k, project.settings.tier, shotNeeds(scene, project));
}
