import type { NodeKind, PortType } from "./types";

export type NodeCategory = "input" | "ai" | "finish";

export interface NodeSpec {
  kind: NodeKind;
  label: string;
  category: NodeCategory;
  icon: string; // lucide icon name, resolved in components/canvas/icons
  description: string;
  inputs: PortType[];
  outputs: PortType[];
  generates?: "image" | "video" | "voice" | "music";
  hasTier?: boolean;
}

export const NODE_SPECS: Record<NodeKind, NodeSpec> = {
  idea: { kind: "idea", label: "Idea", category: "input", icon: "Lightbulb", description: "A sentence about what you want to make", inputs: [], outputs: ["text"] },
  upload: { kind: "upload", label: "Image upload", category: "input", icon: "Upload", description: "Your own photo or reference", inputs: [], outputs: ["image"] },
  product: { kind: "product", label: "Product", category: "input", icon: "Package", description: "Product photo + key benefit for ads", inputs: [], outputs: ["image", "text"] },
  script: { kind: "script", label: "Script writer", category: "ai", icon: "PenLine", description: "Turns an idea into a script with a hook", inputs: ["text"], outputs: ["script"] },
  storyboard: { kind: "storyboard", label: "Storyboard", category: "ai", icon: "LayoutGrid", description: "Splits the script into shots", inputs: ["script", "cast", "style"], outputs: ["storyboard"] },
  character: { kind: "character", label: "Cast lock", category: "ai", icon: "UserRound", description: "Locked characters injected into every shot", inputs: ["image"], outputs: ["cast"] },
  style: { kind: "style", label: "Style lock", category: "ai", icon: "Palette", description: "One look for the whole film", inputs: [], outputs: ["style"] },
  image: { kind: "image", label: "Keyframes", category: "ai", icon: "Image", description: "One image per shot (cheap preview)", inputs: ["storyboard", "image"], outputs: ["image"], generates: "image", hasTier: true },
  video: { kind: "video", label: "Video shots", category: "ai", icon: "Clapperboard", description: "Animates each keyframe into a shot", inputs: ["image", "storyboard"], outputs: ["video"], generates: "video", hasTier: true },
  voice: { kind: "voice", label: "Voiceover", category: "ai", icon: "Mic", description: "Narration and dialogue voices", inputs: ["script", "storyboard"], outputs: ["audio"], generates: "voice", hasTier: true },
  music: { kind: "music", label: "Music", category: "ai", icon: "Music", description: "Original soundtrack that fits the mood", inputs: ["text", "storyboard"], outputs: ["audio"], generates: "music", hasTier: true },
  lipsync: { kind: "lipsync", label: "Lip-sync", category: "ai", icon: "Smile", description: "Matches mouths to dialogue", inputs: ["video", "audio"], outputs: ["video"], hasTier: true },
  captions: { kind: "captions", label: "Captions", category: "ai", icon: "Captions", description: "Word-timed captions with style", inputs: ["audio", "script"], outputs: ["timeline"] },
  translate: { kind: "translate", label: "Translate & dub", category: "ai", icon: "Languages", description: "New language with the same voices", inputs: ["script", "audio"], outputs: ["script", "audio"] },
  assemble: { kind: "assemble", label: "Edit & assemble", category: "finish", icon: "Film", description: "Timeline with transitions and overlays", inputs: ["video", "image", "audio", "timeline"], outputs: ["timeline"] },
  export: { kind: "export", label: "Export", category: "finish", icon: "Send", description: "MP4 with Content Credentials", inputs: ["timeline"], outputs: [] },
};

export const PORT_COLORS: Record<PortType, string> = {
  text: "#a1a1aa",
  script: "#c4b5fd",
  storyboard: "#f0abfc",
  image: "#7dd3fc",
  video: "#fca5a5",
  audio: "#86efac",
  cast: "#fdba74",
  style: "#fde68a",
  timeline: "#e5e7eb",
};

export const CATEGORY_LABEL: Record<NodeCategory, string> = { input: "Inputs", ai: "AI steps", finish: "Finish" };

/** Find the first compatible port pair between two node kinds. */
export function compatiblePort(source: NodeKind, target: NodeKind): PortType | null {
  const outs = NODE_SPECS[source].outputs;
  const ins = NODE_SPECS[target].inputs;
  return outs.find((o) => ins.includes(o)) ?? null;
}
