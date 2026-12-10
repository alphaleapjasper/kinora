import { nanoid } from "nanoid";
import type {
  Aspect,
  Camera,
  Character,
  Format,
  NodeKind,
  Project,
  Scene,
  Shot,
  WorkflowEdge,
  WorkflowNode,
} from "./types";
import { NODE_SPECS, compatiblePort } from "./nodes";
import { getStyle } from "./styles";

export const uid = (prefix: string) => `${prefix}_${nanoid(8)}`;

export const CHARACTER_COLORS = ["#ff9e5e", "#8b7cff", "#5ad1b3", "#f472b6", "#facc15", "#60a5fa"];

export const FORMAT_META: Record<Format, { label: string; aspect: Aspect; seconds: number; blurb: string; style: string }> = {
  short: { label: "Short", aspect: "9:16", seconds: 30, blurb: "30–60s story for Shorts", style: "cinematic" },
  reel: { label: "Reel / TikTok", aspect: "9:16", seconds: 20, blurb: "Fast, hooky vertical", style: "ugc" },
  drama: { label: "Drama episode", aspect: "9:16", seconds: 60, blurb: "Serialized micro-drama", style: "cinematic" },
  kids: { label: "Kids lesson", aspect: "16:9", seconds: 90, blurb: "Gentle, educational, safe", style: "3d-animation" },
  ad: { label: "Ad", aspect: "9:16", seconds: 20, blurb: "Hook → benefit → offer", style: "cinematic" },
  explainer: { label: "Explainer", aspect: "16:9", seconds: 60, blurb: "Teach anything clearly", style: "flat-2d" },
  music: { label: "Music video", aspect: "16:9", seconds: 45, blurb: "Visuals cut to a beat", style: "neon" },
  story: { label: "Story", aspect: "16:9", seconds: 60, blurb: "Narrated tale", style: "watercolor" },
};

export interface SceneInput {
  title: string;
  narration: string;
  visual: string;
  shot?: Shot;
  camera?: Camera;
  durationSec?: number;
  characters?: string[];
}

export function makeScene(input: SceneInput, cast: Character[]): Scene {
  const ids = (input.characters ?? [])
    .map((name) => cast.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id)
    .filter((x): x is string => Boolean(x));
  return {
    id: uid("scn"),
    title: input.title,
    narration: input.narration,
    visual: input.visual,
    shot: input.shot ?? "medium",
    camera: input.camera ?? "push-in",
    durationSec: clampDuration(input.durationSec ?? 4),
    characterIds: ids,
    transition: "fade",
    status: "draft",
  };
}

export function clampDuration(n: number): number {
  return Math.max(1, Math.min(15, Math.round(n * 2) / 2));
}

export function makeCharacter(name: string, description: string, voice: string | undefined, index: number): Character {
  return {
    id: uid("chr"),
    name,
    description,
    voice: voice ?? "Warm, natural",
    locked: true,
    color: CHARACTER_COLORS[index % CHARACTER_COLORS.length],
  };
}

const DEFAULT_PIPELINES: Record<Format, NodeKind[]> = {
  short: ["idea", "script", "style", "storyboard", "image", "video", "voice", "music", "assemble", "export"],
  reel: ["idea", "script", "style", "storyboard", "image", "video", "music", "captions", "assemble", "export"],
  drama: ["idea", "script", "character", "style", "storyboard", "image", "video", "voice", "lipsync", "assemble", "export"],
  kids: ["idea", "script", "character", "style", "storyboard", "image", "video", "voice", "music", "captions", "assemble", "export"],
  ad: ["product", "script", "style", "storyboard", "image", "video", "voice", "music", "captions", "assemble", "export"],
  explainer: ["idea", "script", "style", "storyboard", "image", "voice", "captions", "assemble", "export"],
  music: ["idea", "music", "style", "storyboard", "image", "video", "assemble", "export"],
  story: ["idea", "script", "character", "style", "storyboard", "image", "voice", "music", "assemble", "export"],
};

/** Lay a pipeline of node kinds out as a left-to-right graph with auto-wired edges. */
export function buildGraph(kinds: NodeKind[]): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const columns: Record<string, number> = {
    idea: 0, upload: 0, product: 0,
    script: 1, character: 1, style: 1,
    storyboard: 2, music: 2,
    image: 3, voice: 3,
    video: 4, captions: 4, translate: 4,
    lipsync: 5,
    assemble: 6,
    export: 7,
  };
  const rowCount: Record<number, number> = {};
  const nodes: WorkflowNode[] = kinds.map((kind) => {
    const col = columns[kind] ?? 3;
    const row = rowCount[col] ?? 0;
    rowCount[col] = row + 1;
    return {
      id: uid("node"),
      type: "kinora",
      position: { x: col * 270, y: row * 150 + (col % 2) * 40 },
      data: { kind, label: NODE_SPECS[kind].label, status: "idle", tier: NODE_SPECS[kind].hasTier ? "balanced" : undefined },
    };
  });
  const edges: WorkflowEdge[] = [];
  // Wire each node to the nearest earlier node that produces a compatible port.
  nodes.forEach((target, ti) => {
    const wanted = NODE_SPECS[target.data.kind].inputs;
    const usedPorts = new Set<string>();
    for (let si = ti - 1; si >= 0; si--) {
      const source = nodes[si];
      const port = compatiblePort(source.data.kind, target.data.kind);
      if (port && wanted.includes(port) && !usedPorts.has(port)) {
        usedPorts.add(port);
        edges.push({ id: uid("edge"), source: source.id, target: target.id });
      }
    }
  });
  return { nodes, edges };
}

export function pipelineFor(format: Format): NodeKind[] {
  return DEFAULT_PIPELINES[format];
}

export function createProject(opts: Partial<Project> & { format?: Format }): Project {
  const format = opts.format ?? "short";
  const meta = FORMAT_META[format];
  const styleId = opts.bible?.style.preset ?? meta.style;
  const style = getStyle(styleId);
  const now = Date.now();
  return {
    id: uid("prj"),
    title: opts.title ?? "Untitled project",
    logline: opts.logline ?? "",
    format,
    aspect: opts.aspect ?? meta.aspect,
    fps: 30,
    templateId: opts.templateId,
    remixOf: opts.remixOf,
    bible: opts.bible ?? { style: { preset: style.id, notes: "", palette: style.palette }, cast: [] },
    scenes: opts.scenes ?? [],
    overlays: opts.overlays ?? [],
    audio: opts.audio ?? { music: { mood: "uplifting", title: "Original score", volume: 0.6 }, voiceover: true, captions: format === "reel" || format === "ad" ? "bold-pop" : null },
    graph: opts.graph ?? buildGraph(pipelineFor(format)),
    slots: opts.slots ?? [],
    settings: opts.settings ?? { tier: "balanced", kidsSafe: format === "kids", budgetCredits: 2000, autoApproveBelow: 0 },
    createdAt: now,
    updatedAt: now,
  };
}

export function projectDuration(p: Project): number {
  return p.scenes.reduce((a, s) => a + s.durationSec, 0);
}

export function sceneStart(p: Project, sceneId: string): number {
  let t = 0;
  for (const s of p.scenes) {
    if (s.id === sceneId) return t;
    t += s.durationSec;
  }
  return t;
}
