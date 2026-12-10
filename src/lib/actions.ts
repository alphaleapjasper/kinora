"use client";

import type { Format, Project, StudioTab } from "./types";
import { createProject, uid } from "./project";
import { projectFromTemplate, type Template } from "./templates";
import { useProjects, useUI } from "./store";
import { go } from "./nav";
import { sendToDirector } from "./agent/client";
import { trashOnServer } from "./account";

/** Shared UI actions used by Home, Explore and the studio. */

export function openProject(id: string, tab: StudioTab = "story") {
  useUI.getState().set({ currentProjectId: id, tab, selection: {} });
  go(`/studio/${id}`);
}

export function startFromIdea(idea: string, format?: Format) {
  const p = createProject({ format, title: "Untitled project" });
  useProjects.getState().upsert(p);
  useUI.getState().set({ dockOpen: true });
  openProject(p.id, "story");
  void sendToDirector(idea, { screen: "studio/story", projectId: p.id });
}

export function startFromTemplate(t: Template, values: Record<string, string>) {
  const p = projectFromTemplate(t, values);
  useProjects.getState().upsert(p);
  openProject(p.id, "story");
  useUI.getState().toast({ tone: "success", title: `“${p.title}” is ready`, body: "Every scene is editable. Preview keyframes when it reads right." });
  return p;
}

/** Keep a template's structure, style and pacing; let the Director rewrite every scene for a new idea. */
export function remixTemplateWithIdea(t: Template, idea: string) {
  const base = projectFromTemplate(t);
  // The cast belongs to the template's story, not the user's idea: drop it so the Director casts fresh.
  const p: Project = {
    ...base,
    title: `${t.title} → remix`,
    bible: { ...base.bible, cast: [] },
    scenes: base.scenes.map((s) => ({ ...s, characterIds: [] })),
    remixOf: t.id,
  };
  useProjects.getState().upsert(p);
  useUI.getState().set({ dockOpen: true });
  openProject(p.id, "story");
  void sendToDirector(`Adapt this workflow to my idea: "${idea}". Keep the structure, style and pacing, but rewrite every scene for my idea.`, { screen: "studio/story", projectId: p.id });
}

export function duplicateProject(id: string): string | null {
  const src = useProjects.getState().projects[id];
  if (!src) return null;
  const now = Date.now();
  const copy: Project = {
    ...structuredClone(src),
    id: uid("prj"),
    title: `${src.title} (copy)`,
    remixOf: src.id,
    createdAt: now,
    updatedAt: now,
  };
  useProjects.getState().upsert(copy);
  useUI.getState().toast({ tone: "success", title: "Duplicated", body: `“${copy.title}” keeps every scene, asset and setting.` });
  return copy.id;
}

export async function deleteProject(id: string) {
  const p = useProjects.getState().projects[id];
  let trashed = false;
  try {
    trashed = await trashOnServer(id);
  } catch {
    useUI.getState().toast({ tone: "error", title: "Couldn't delete", body: "The server didn't respond. Try again." });
    return;
  }
  useProjects.getState().remove(id);
  if (p) useUI.getState().toast({ tone: "info", title: `Deleted “${p.title}”`, body: trashed ? "It's in the Trash for 30 days." : undefined });
}
