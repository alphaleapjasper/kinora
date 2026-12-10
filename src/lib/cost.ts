import type { Project, Scene, Tier } from "./types";
import { routeModel, shotNeeds } from "./router";

export type GenKind = "image" | "video" | "voice" | "music";

export interface CostLine {
  label: string;
  model: string;
  credits: number;
}

export interface CostEstimate {
  lines: CostLine[];
  total: number;
}

export const RENDER_COST: Record<string, number> = { "720p": 2, "1080p": 5, "4k": 15 };

export function estimate(project: Project, kinds: GenKind[], sceneIds?: string[], tierOverride?: Tier): CostEstimate {
  const tier = tierOverride ?? project.settings.tier;
  const scenes = sceneIds?.length ? project.scenes.filter((s) => sceneIds.includes(s.id)) : project.scenes;
  const lines: CostLine[] = [];
  for (const kind of kinds) {
    if (kind === "music") {
      const m = routeModel("music", tier);
      lines.push({ label: "Music bed", model: m.name, credits: m.price });
      continue;
    }
    const perModel = new Map<string, { name: string; credits: number; count: number }>();
    for (const s of scenes) {
      const m = routeModel(kind, tier, shotNeeds(s, project));
      const credits = kind === "video" ? Math.ceil(m.price * s.durationSec) : m.price;
      const cur = perModel.get(m.id) ?? { name: m.name, credits: 0, count: 0 };
      cur.credits += credits;
      cur.count += 1;
      perModel.set(m.id, cur);
    }
    const noun = kind === "image" ? "keyframe" : kind === "video" ? "shot" : "voice line";
    for (const v of perModel.values()) {
      lines.push({ label: `${v.count} ${noun}${v.count === 1 ? "" : "s"}`, model: v.name, credits: v.credits });
    }
  }
  return { lines, total: lines.reduce((a, l) => a + l.credits, 0) };
}

export function sceneVideoCost(scene: Scene, project: Project): number {
  const m = routeModel("video", project.settings.tier, shotNeeds(scene, project));
  return Math.ceil(m.price * scene.durationSec);
}

export function totalDuration(project: Project): number {
  return project.scenes.reduce((a, s) => a + s.durationSec, 0);
}

export function fullProductionEstimate(project: Project): CostEstimate {
  const kinds: GenKind[] = ["image", "video"];
  if (project.audio.voiceover) kinds.push("voice");
  if (project.audio.music) kinds.push("music");
  return estimate(project, kinds);
}
