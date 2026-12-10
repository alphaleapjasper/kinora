import type { Project, Selection } from "../types";

/** Compact, cache-friendly project snapshot sent with each Director turn. */
export function projectSnapshot(p: Project | null) {
  if (!p) return null;
  return {
    id: p.id,
    title: p.title,
    logline: p.logline,
    format: p.format,
    aspect: p.aspect,
    tier: p.settings.tier,
    kidsSafe: p.settings.kidsSafe,
    style: { preset: p.bible.style.preset, notes: p.bible.style.notes },
    cast: p.bible.cast.map((c) => ({ name: c.name, description: c.description, voice: c.voice })),
    scenes: p.scenes.map((s, i) => ({
      n: i + 1,
      id: s.id,
      title: s.title,
      narration: s.narration,
      visual: s.visual,
      shot: s.shot,
      camera: s.camera,
      durationSec: s.durationSec,
      characters: s.characterIds.map((id) => p.bible.cast.find((c) => c.id === id)?.name).filter(Boolean),
      status: s.status,
      keyframe: Boolean(s.keyframe),
      clip: Boolean(s.clip),
    })),
    totalSec: p.scenes.reduce((a, s) => a + s.durationSec, 0),
    overlays: p.overlays.map((o) => ({ text: o.text, at: o.startSec })),
    music: p.audio.music?.mood ?? null,
    captions: p.audio.captions,
    voiceover: p.audio.voiceover,
    workflow: { nodes: p.graph.nodes.map((n) => ({ id: n.id, kind: n.data.kind, status: n.data.status })), edges: p.graph.edges.length },
  };
}

export type Snapshot = NonNullable<ReturnType<typeof projectSnapshot>>;

export function buildContext(opts: { screen: string; selection: Selection; project: Project | null; credits: number; exploreGenre?: string | null }) {
  const sel = opts.selection;
  const selected = sel.sceneId
    ? `scene ${sel.sceneId}${opts.project ? ` ("${opts.project.scenes.find((s) => s.id === sel.sceneId)?.title ?? ""}")` : ""}`
    : sel.nodeId
      ? `workflow node ${sel.nodeId}`
      : sel.overlayId
        ? `text overlay ${sel.overlayId}`
        : "nothing";
  return [
    "<context>",
    `screen: ${opts.screen}${opts.exploreGenre ? ` (filter: ${opts.exploreGenre})` : ""}`,
    `selected: ${selected}`,
    `credits_available: ${opts.credits}`,
    `project: ${opts.project ? JSON.stringify(projectSnapshot(opts.project)) : "none (no project open yet)"}`,
    "</context>",
  ].join("\n");
}

export function parseContext(text: string): { screen: string; selected: string; project: Snapshot | null } {
  const screen = /screen: ([^\n]+)/.exec(text)?.[1] ?? "home";
  const selected = /selected: ([^\n]+)/.exec(text)?.[1] ?? "nothing";
  const raw = /project: (\{[\s\S]*\})\n<\/context>/.exec(text)?.[1];
  let project: Snapshot | null = null;
  if (raw) {
    try {
      project = JSON.parse(raw) as Snapshot;
    } catch {
      project = null;
    }
  }
  return { screen, selected, project };
}
