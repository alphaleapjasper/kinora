export interface StylePreset {
  id: string;
  name: string;
  prompt: string;
  palette: string[];
  mood: "warm" | "cool" | "dark" | "bright" | "pastel";
}

/** Look presets. `prompt` is injected into every shot prompt (see lib/prompt.ts). */
export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "cinematic",
    name: "Cinematic",
    prompt: "cinematic film still, anamorphic lens, shallow depth of field, motivated lighting, subtle film grain",
    palette: ["#0f1a2b", "#28466b", "#e09f5a", "#f6d7a7"],
    mood: "warm",
  },
  {
    id: "anime",
    name: "Anime",
    prompt: "hand-drawn anime style, cel shading, painterly backgrounds, vivid sky, expressive characters",
    palette: ["#1d3a6e", "#4f8fd6", "#ffb7c5", "#fff3d6"],
    mood: "bright",
  },
  {
    id: "3d-animation",
    name: "3D Animation",
    prompt: "stylized 3D animated feature look, soft global illumination, rounded shapes, warm rim light",
    palette: ["#253b5e", "#5aa3d9", "#ffc65c", "#ff8a5b"],
    mood: "bright",
  },
  {
    id: "claymation",
    name: "Claymation",
    prompt: "stop-motion claymation, handmade clay textures, miniature set, tactile fingerprints, soft key light",
    palette: ["#5b3a29", "#c8794b", "#f2c38b", "#8fb3a3"],
    mood: "warm",
  },
  {
    id: "watercolor",
    name: "Watercolor",
    prompt: "storybook watercolor illustration, soft washes, paper texture, gentle pastel palette",
    palette: ["#9cc7d9", "#f3d2c1", "#c4e0b2", "#fdf6e3"],
    mood: "pastel",
  },
  {
    id: "documentary",
    name: "Documentary",
    prompt: "natural documentary footage, available light, realistic color, handheld intimacy",
    palette: ["#2c3a2e", "#6b7f5a", "#c9b38a", "#e8e2d0"],
    mood: "cool",
  },
  {
    id: "ugc",
    name: "UGC Phone",
    prompt: "vertical smartphone footage, authentic creator vibe, natural window light, slight handheld shake",
    palette: ["#3d2e3f", "#a7728c", "#f4c7a1", "#fff1e6"],
    mood: "warm",
  },
  {
    id: "flat-2d",
    name: "Flat 2D",
    prompt: "flat 2D vector animation, bold shapes, clean outlines, limited palette, motion graphics",
    palette: ["#262a5b", "#ff6f59", "#ffd166", "#06d6a0"],
    mood: "bright",
  },
  {
    id: "noir",
    name: "Noir",
    prompt: "high-contrast film noir, hard shadows, venetian blind light, smoky atmosphere, monochrome with a red accent",
    palette: ["#0a0a0c", "#2b2b33", "#8d8d99", "#c8102e"],
    mood: "dark",
  },
  {
    id: "neon",
    name: "Neon Future",
    prompt: "neon-lit future city, wet reflective streets, volumetric haze, magenta and cyan glow",
    palette: ["#0b0620", "#3a0ca3", "#f72585", "#4cc9f0"],
    mood: "dark",
  },
];

export function getStyle(id: string): StylePreset {
  return STYLE_PRESETS.find((s) => s.id === id) ?? STYLE_PRESETS[0];
}
