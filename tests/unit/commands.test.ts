import { describe, expect, it } from "vitest";
import { addScene, deleteScene, remixProject, removeCharacter, setProject, splitScene, updateScene } from "@/lib/commands";
import { createProject } from "@/lib/project";
import { sampleProject } from "./fixtures";

describe("project commands", () => {
  it("creates a storyboard with cast linked to scenes", () => {
    const p = sampleProject();
    expect(p.scenes).toHaveLength(3);
    expect(p.bible.cast[0].name).toBe("Pip");
    expect(p.scenes[0].characterIds).toEqual([p.bible.cast[0].id]);
  });

  it("marks a scene stale and drops its clip when the visual changes (FR-STO-021)", () => {
    const p = sampleProject();
    const s = p.scenes[0];
    const withMedia = { ...p, scenes: p.scenes.map((x) => (x.id === s.id ? { ...x, status: "ready" as const, keyframe: { id: "a", kind: "image" as const, url: "k", model: "m", cost: 1, createdAt: 0 }, clip: { id: "b", kind: "video" as const, url: "c", model: "m", cost: 1, createdAt: 0 } } : x)) };
    const next = updateScene(withMedia, { sceneId: s.id, visual: "Pip rolls into a bright kitchen" });
    const n = next.scenes[0];
    expect(n.status).toBe("draft");
    expect(n.clip).toBeUndefined();
    expect(n.keyframe?.url).toBe("k");
  });

  it("keeps media when only narration changes", () => {
    const p = sampleProject();
    const withClip = { ...p, scenes: p.scenes.map((x, i) => (i === 0 ? { ...x, status: "ready" as const, clip: { id: "b", kind: "video" as const, url: "c", model: "m", cost: 1, createdAt: 0 } } : x)) };
    const next = updateScene(withClip, { sceneId: p.scenes[0].id, narration: "PIP: Anyone home?" });
    expect(next.scenes[0].clip?.url).toBe("c");
    expect(next.scenes[0].status).toBe("ready");
  });

  it("clamps scene durations to 1–15 seconds (TR-DOC-007)", () => {
    const p = sampleProject();
    expect(updateScene(p, { sceneId: p.scenes[0].id, durationSec: 15 }).scenes[0].durationSec).toBeLessThanOrEqual(15);
    expect(updateScene(p, { sceneId: p.scenes[0].id, durationSec: 1 }).scenes[0].durationSec).toBeGreaterThanOrEqual(1);
  });

  it("adds after a given scene and deletes by id", () => {
    const p = sampleProject();
    const added = addScene(p, { afterSceneId: p.scenes[0].id, title: "Middle", narration: "", visual: "A cat watches" });
    expect(added.scenes.map((s) => s.title)).toEqual(["Opening", "Middle", "Discovery", "Ending"]);
    const removed = deleteScene(added, { sceneId: added.scenes[1].id });
    expect(removed.scenes.map((s) => s.title)).toEqual(["Opening", "Discovery", "Ending"]);
  });

  it("splits a scene into two that add up to the original", () => {
    const p = sampleProject();
    const next = splitScene(p, p.scenes[2].id, 1.5);
    expect(next.scenes).toHaveLength(4);
    expect(next.scenes[2].durationSec + next.scenes[3].durationSec).toBeCloseTo(4);
  });

  it("removing a character removes it from every scene (TR-DOC-004)", () => {
    const p = sampleProject();
    const next = removeCharacter(p, p.bible.cast[0].id);
    expect(next.bible.cast).toHaveLength(0);
    expect(next.scenes.every((s) => s.characterIds.length === 0)).toBe(true);
  });

  it("switching to the kids format turns kids-safe on", () => {
    expect(setProject(sampleProject(), { format: "kids" }).settings.kidsSafe).toBe(true);
  });

  it("remix keeps what was asked and records lineage (FR-RMX-004, FR-RMX-007)", () => {
    const src = sampleProject();
    const r = remixProject(src, { idea: "Same, but a bakery", keep: ["cast", "style", "structure"] }, createProject({ format: src.format }));
    expect(r.remixOf).toBe(src.id);
    expect(r.id).not.toBe(src.id);
    expect(r.bible.cast.map((c) => c.name)).toEqual(["Pip"]);
    expect(r.scenes).toHaveLength(3);
    expect(r.scenes.every((s) => !s.clip && !s.keyframe && s.status === "draft")).toBe(true);
    expect(r.scenes[0].characterIds[0]).toBe(r.bible.cast[0].id);
  });
});
