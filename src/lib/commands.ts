import type { Project, Scene, TextOverlay, NodeKind, WorkflowNode } from "./types";
import type { ToolInput } from "./agent/tools";
import { clampDuration, makeCharacter, makeScene, uid, CHARACTER_COLORS } from "./project";
import { getStyle } from "./styles";
import { NODE_SPECS, compatiblePort } from "./nodes";

/**
 * Pure project reducers. The UI and the Director both call these, so anything
 * one can do the other can too, and every change goes through the same undo stack.
 */

const touch = (p: Project): Project => ({ ...p, updatedAt: Date.now() });

export function createStoryboard(p: Project, i: ToolInput<"create_storyboard">): Project {
  let cast = p.bible.cast;
  if (i.cast?.length) {
    cast = [...cast];
    for (const c of i.cast) {
      const existing = cast.findIndex((x) => x.name.toLowerCase() === c.name.toLowerCase());
      if (existing >= 0) cast[existing] = { ...cast[existing], description: c.description, voice: c.voice ?? cast[existing].voice };
      else cast.push(makeCharacter(c.name, c.description, c.voice, cast.length));
    }
  }
  const scenes = i.scenes.map((s) => makeScene(s, cast));
  const style = i.style ? getStyle(i.style.preset) : null;
  return touch({
    ...p,
    title: i.title ?? p.title,
    logline: i.logline ?? p.logline,
    format: i.format ?? p.format,
    aspect: i.aspect ?? p.aspect,
    settings: i.format === "kids" ? { ...p.settings, kidsSafe: true } : p.settings,
    bible: {
      cast,
      style: style ? { preset: style.id, notes: i.style?.notes ?? p.bible.style.notes, palette: style.palette } : p.bible.style,
    },
    scenes: i.mode === "append" ? [...p.scenes, ...scenes] : scenes,
  });
}

export function updateScene(p: Project, i: ToolInput<"update_scene">): Project {
  const idx = p.scenes.findIndex((s) => s.id === i.sceneId);
  if (idx < 0) throw new Error(`No scene with id ${i.sceneId}`);
  const prev = p.scenes[idx];
  const characterIds = i.characters
    ? i.characters.map((n) => p.bible.cast.find((c) => c.name.toLowerCase() === n.toLowerCase())?.id).filter((x): x is string => !!x)
    : prev.characterIds;
  const visualChanged = (i.visual && i.visual !== prev.visual) || (i.shot && i.shot !== prev.shot);
  const next: Scene = {
    ...prev,
    ...(i.title !== undefined && { title: i.title }),
    ...(i.narration !== undefined && { narration: i.narration }),
    ...(i.visual !== undefined && { visual: i.visual }),
    ...(i.shot && { shot: i.shot }),
    ...(i.camera && { camera: i.camera }),
    ...(i.transition && { transition: i.transition }),
    ...(i.durationSec !== undefined && { durationSec: clampDuration(i.durationSec) }),
    characterIds,
    // A changed visual invalidates generated media; keep the old keyframe as a stale preview.
    ...(visualChanged && { status: "draft" as const, clip: undefined }),
  };
  const scenes = [...p.scenes];
  scenes[idx] = next;
  return touch({ ...p, scenes });
}

export function addScene(p: Project, i: ToolInput<"add_scene">): Project {
  const scene = makeScene(i, p.bible.cast);
  const scenes = [...p.scenes];
  const at = i.afterSceneId ? scenes.findIndex((s) => s.id === i.afterSceneId) + 1 : scenes.length;
  scenes.splice(at <= 0 ? scenes.length : at, 0, scene);
  return touch({ ...p, scenes });
}

export function deleteScene(p: Project, i: ToolInput<"delete_scene">): Project {
  if (!p.scenes.some((s) => s.id === i.sceneId)) throw new Error(`No scene with id ${i.sceneId}`);
  return touch({ ...p, scenes: p.scenes.filter((s) => s.id !== i.sceneId) });
}

export function duplicateScene(p: Project, sceneId: string): Project {
  const idx = p.scenes.findIndex((s) => s.id === sceneId);
  if (idx < 0) return p;
  const copy = { ...p.scenes[idx], id: uid("scn"), title: `${p.scenes[idx].title} (copy)` };
  const scenes = [...p.scenes];
  scenes.splice(idx + 1, 0, copy);
  return touch({ ...p, scenes });
}

export function splitScene(p: Project, sceneId: string, atSec: number): Project {
  const idx = p.scenes.findIndex((s) => s.id === sceneId);
  if (idx < 0) return p;
  const s = p.scenes[idx];
  const first = clampDuration(atSec);
  if (first <= 0.5 || first >= s.durationSec - 0.5) return p;
  const sentences = s.narration.match(/[^.!?]+[.!?]*/g) ?? [s.narration];
  const half = Math.ceil(sentences.length / 2);
  const a: Scene = { ...s, durationSec: first, narration: sentences.slice(0, half).join("").trim() };
  const b: Scene = { ...s, id: uid("scn"), title: `${s.title} (2)`, durationSec: clampDuration(s.durationSec - first), narration: sentences.slice(half).join("").trim(), transition: "cut" };
  const scenes = [...p.scenes];
  scenes.splice(idx, 1, a, b);
  return touch({ ...p, scenes });
}

export function reorderScenes(p: Project, i: ToolInput<"reorder_scenes">): Project {
  const byId = new Map(p.scenes.map((s) => [s.id, s]));
  const ordered = i.sceneIds.map((id) => byId.get(id)).filter((s): s is Scene => !!s);
  const rest = p.scenes.filter((s) => !i.sceneIds.includes(s.id));
  return touch({ ...p, scenes: [...ordered, ...rest] });
}

export function moveScene(p: Project, sceneId: string, toIndex: number): Project {
  const from = p.scenes.findIndex((s) => s.id === sceneId);
  if (from < 0) return p;
  const scenes = [...p.scenes];
  const [s] = scenes.splice(from, 1);
  scenes.splice(Math.max(0, Math.min(scenes.length, toIndex)), 0, s);
  return touch({ ...p, scenes });
}

export function addCharacter(p: Project, i: ToolInput<"add_character">): Project {
  const cast = [...p.bible.cast];
  const idx = cast.findIndex((c) => c.name.toLowerCase() === i.name.toLowerCase());
  if (idx >= 0) cast[idx] = { ...cast[idx], description: i.description, voice: i.voice ?? cast[idx].voice };
  else cast.push(makeCharacter(i.name, i.description, i.voice, cast.length));
  return touch({ ...p, bible: { ...p.bible, cast } });
}

export function removeCharacter(p: Project, id: string): Project {
  return touch({
    ...p,
    bible: { ...p.bible, cast: p.bible.cast.filter((c) => c.id !== id) },
    scenes: p.scenes.map((s) => ({ ...s, characterIds: s.characterIds.filter((c) => c !== id) })),
  });
}

export function updateCharacter(p: Project, id: string, patch: Partial<{ name: string; description: string; voice: string }>): Project {
  return touch({ ...p, bible: { ...p.bible, cast: p.bible.cast.map((c) => (c.id === id ? { ...c, ...patch } : c)) } });
}

export function updateStyle(p: Project, i: ToolInput<"update_style">): Project {
  const style = i.preset ? getStyle(i.preset) : null;
  return touch({
    ...p,
    bible: {
      ...p.bible,
      style: {
        preset: style?.id ?? p.bible.style.preset,
        palette: style?.palette ?? p.bible.style.palette,
        notes: i.notes ?? p.bible.style.notes,
      },
    },
  });
}

export function setProject(p: Project, i: ToolInput<"set_project">): Project {
  return touch({
    ...p,
    ...(i.title && { title: i.title }),
    ...(i.logline !== undefined && { logline: i.logline }),
    ...(i.format && { format: i.format }),
    ...(i.aspect && { aspect: i.aspect }),
    settings: {
      ...p.settings,
      ...(i.tier && { tier: i.tier }),
      ...(i.kidsSafe !== undefined && { kidsSafe: i.kidsSafe }),
      ...(i.format === "kids" && { kidsSafe: true }),
    },
    audio: { ...p.audio, ...(i.voiceover !== undefined && { voiceover: i.voiceover }) },
  });
}

export function addTextOverlay(p: Project, i: ToolInput<"add_text_overlay">): Project {
  const o: TextOverlay = {
    id: uid("ovl"),
    text: i.text,
    startSec: i.startSec,
    durationSec: i.durationSec ?? 2.5,
    position: i.position ?? "center",
    style: i.style ?? "headline",
  };
  return touch({ ...p, overlays: [...p.overlays, o] });
}

export function updateOverlay(p: Project, id: string, patch: Partial<TextOverlay>): Project {
  return touch({ ...p, overlays: p.overlays.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
}

export function deleteOverlay(p: Project, id: string): Project {
  return touch({ ...p, overlays: p.overlays.filter((o) => o.id !== id) });
}

export function setMusic(p: Project, i: ToolInput<"set_music">): Project {
  return touch({
    ...p,
    audio: { ...p.audio, music: i.enabled ? { mood: i.mood ?? p.audio.music?.mood ?? "uplifting", title: "Original score", volume: p.audio.music?.volume ?? 0.6 } : null },
  });
}

export function setCaptions(p: Project, i: ToolInput<"set_captions">): Project {
  return touch({ ...p, audio: { ...p.audio, captions: i.style === "off" ? null : i.style } });
}

export function addWorkflowNode(p: Project, i: ToolInput<"add_workflow_node"> & { position?: { x: number; y: number } }): { project: Project; nodeId: string } {
  const from = i.connectFrom ? p.graph.nodes.find((n) => n.id === i.connectFrom) : undefined;
  const maxX = p.graph.nodes.reduce((m, n) => Math.max(m, n.position.x), 0);
  const node: WorkflowNode = {
    id: uid("node"),
    type: "kinora",
    position: i.position ?? (from ? { x: from.position.x + 270, y: from.position.y + 30 } : { x: maxX + 270, y: 60 }),
    data: { kind: i.kind as NodeKind, label: NODE_SPECS[i.kind as NodeKind].label, status: "idle", tier: NODE_SPECS[i.kind as NodeKind].hasTier ? p.settings.tier : undefined },
  };
  const edges = [...p.graph.edges];
  if (from) {
    if (!compatiblePort(from.data.kind, node.data.kind)) throw new Error(`${NODE_SPECS[from.data.kind].label} can't feed ${node.data.label}`);
    edges.push({ id: uid("edge"), source: from.id, target: node.id });
  }
  return { project: touch({ ...p, graph: { nodes: [...p.graph.nodes, node], edges } }), nodeId: node.id };
}

export function connectWorkflowNodes(p: Project, i: ToolInput<"connect_workflow_nodes">): Project {
  const s = p.graph.nodes.find((n) => n.id === i.source);
  const t = p.graph.nodes.find((n) => n.id === i.target);
  if (!s || !t) throw new Error("Unknown node id");
  if (!compatiblePort(s.data.kind, t.data.kind)) throw new Error(`${s.data.label} output can't connect to ${t.data.label} input`);
  if (p.graph.edges.some((e) => e.source === s.id && e.target === t.id)) return p;
  return touch({ ...p, graph: { ...p.graph, edges: [...p.graph.edges, { id: uid("edge"), source: s.id, target: t.id }] } });
}

/** Build a remix: new project carrying over chosen parts. */
export function remixProject(p: Project, i: ToolInput<"remix_project">, base: Project): Project {
  const keep = new Set(i.keep);
  let cast = keep.has("cast") ? p.bible.cast.map((c) => ({ ...c, id: uid("chr") })) : [];
  const idMap = new Map(p.bible.cast.map((c, idx) => [c.id, cast[idx]?.id]));
  let scenes: Scene[];
  if (i.scenes?.length) {
    scenes = i.scenes.map((s) => makeScene(s, cast));
  } else if (keep.has("structure")) {
    scenes = p.scenes.map((s) => ({
      ...s,
      id: uid("scn"),
      status: "draft",
      keyframe: undefined,
      clip: undefined,
      voice: undefined,
      characterIds: s.characterIds.map((c) => idMap.get(c)).filter((x): x is string => !!x),
    }));
  } else scenes = [];
  if (!keep.has("cast")) cast = [];
  return {
    ...base,
    title: i.title ?? `${p.title} (remix)`,
    logline: i.idea,
    format: p.format,
    aspect: p.aspect,
    remixOf: p.id,
    templateId: p.templateId,
    bible: { cast, style: keep.has("style") ? p.bible.style : base.bible.style },
    scenes,
    overlays: [],
    audio: { ...p.audio, music: keep.has("music") ? p.audio.music : base.audio.music },
    graph: { nodes: p.graph.nodes.map((n) => ({ ...n, data: { ...n.data, status: "idle" } })), edges: p.graph.edges },
    slots: p.slots,
    settings: p.settings,
  };
}

export { CHARACTER_COLORS };
