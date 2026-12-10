/** Pure generation planning, shared by the browser and the server (which re-prices quotes itself). */
import type { Project, Tier } from "./types";
import { estimate, RENDER_COST, type CostLine, type GenKind } from "./cost";

export interface Plan {
  kinds: GenKind[];
  sceneIds: string[];
  lines: CostLine[];
  total: number;
  tier: Tier;
  /** true when the user asked for keyframes; false when they were added only because video needs them */
  explicitImage: boolean;
}

export function planGeneration(project: Project, kinds: GenKind[], sceneIds?: string[], tier?: Tier): Plan {
  const t = tier ?? project.settings.tier;
  const ids = sceneIds?.length ? sceneIds.filter((id) => project.scenes.some((s) => s.id === id)) : project.scenes.map((s) => s.id);
  const want = new Set(kinds);
  // Video needs a keyframe first; include keyframes for scenes that lack one (preview-before-pay).
  const missingKeyframes = want.has("video") && !want.has("image") ? ids.filter((id) => !project.scenes.find((s) => s.id === id)?.keyframe) : [];
  const lines: CostLine[] = [];
  if (missingKeyframes.length) lines.push(...estimate(project, ["image"], missingKeyframes, t).lines);
  const narrated = ids.filter((id) => (project.scenes.find((s) => s.id === id)?.narration ?? "").trim().length > 0);
  for (const k of kinds) {
    if (k === "voice") lines.push(...(narrated.length ? estimate(project, ["voice"], narrated, t).lines : []));
    else lines.push(...estimate(project, [k], ids, t).lines);
  }
  const ordered: GenKind[] = (["image", "video", "voice", "music"] as GenKind[]).filter((k) => want.has(k) || (k === "image" && missingKeyframes.length > 0));
  return { kinds: ordered, sceneIds: ids, lines, total: lines.reduce((a, l) => a + l.credits, 0), tier: t, explicitImage: want.has("image") };
}


/** What a spend is for. The server re-computes the price from its own copy of the project. */
export type SpendRequest =
  | { type: "generate"; kinds: GenKind[]; sceneIds?: string[]; tier?: Tier }
  | { type: "workflow"; kinds: GenKind[] }
  | { type: "export"; resolution: "720p" | "1080p" | "4k"; preset: string };

export function priceRequest(project: Project, req: SpendRequest): { lines: CostLine[]; total: number; title: string } {
  if (req.type === "export") {
    const credits = RENDER_COST[req.resolution] ?? 5;
    return { lines: [{ label: `Render ${req.resolution} ${req.preset} + Content Credentials`, model: "Render farm", credits }], total: credits, title: "Export video" };
  }
  const plan = planGeneration(project, req.kinds, req.type === "generate" ? req.sceneIds : undefined, req.type === "generate" ? req.tier : undefined);
  return { lines: plan.lines, total: plan.total, title: req.type === "workflow" ? "Run workflow" : `Generate ${plan.kinds.join(" + ")}` };
}
