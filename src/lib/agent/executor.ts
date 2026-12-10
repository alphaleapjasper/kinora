"use client";

import type { ToolInput, ToolName } from "./tools";
import type { Project } from "../types";
import * as cmd from "../commands";
import { createProject } from "../project";
import { estimate } from "../cost";
import { exportVideo, generate, runWorkflow } from "../generation";
import { useProjects, useUI } from "../store";
import { go } from "../nav";

export interface ExecResult {
  ok: boolean;
  content: string; // returned to the model as tool_result
  label: string; // shown to the user as an action chip
  projectId: string | null;
  undoable?: boolean;
}

export const KIDS_SAFE_REFUSAL =
  "Refused: only the user can turn kids-safe mode off. Tell them it is in the Story Bible under Safety & spending.";

function declineLabel(summary: string, fallback: string) {
  if (summary.startsWith("Over this project's budget cap")) return "Blocked by the budget cap · 0 credits";
  if (summary.startsWith("Not enough credits")) return "Not enough credits · 0 credits";
  return fallback;
}

const getProject = (id: string | null): Project | null => (id ? useProjects.getState().projects[id] ?? null : null);

function openStudio(projectId: string, tab?: "story" | "canvas" | "edit" | "export") {
  const ui = useUI.getState();
  if (tab) ui.set({ tab });
  ui.set({ currentProjectId: projectId });
  if (typeof window !== "undefined" && window.location.pathname !== `/studio/${projectId}`) go(`/studio/${projectId}`);
}

function sceneList(p: Project) {
  return p.scenes.map((s, i) => `${i + 1}. ${s.id} "${s.title}" (${s.durationSec}s)`).join("; ");
}

/** Apply a pure project command; throws are reported back to the model as is_error results. */
function mutate(projectId: string | null, fn: (p: Project) => Project): Project {
  const p = getProject(projectId);
  if (!p) throw new Error("No project is open. Create a storyboard first.");
  const next = fn(p);
  useProjects.getState().update(p.id, () => next);
  return next;
}

export async function executeTool(name: ToolName, data: unknown, projectId: string | null): Promise<ExecResult> {
  try {
    switch (name) {
      case "create_storyboard": {
        const i = data as ToolInput<"create_storyboard">;
        let p = getProject(projectId);
        if (!p) {
          p = createProject({ format: i.format ?? "short", title: i.title });
          useProjects.getState().upsert(p);
        }
        const next = mutate(p.id, (x) => cmd.createStoryboard(x, i));
        openStudio(next.id, "story");
        return {
          ok: true,
          content: `OK. Project ${next.id} now has ${next.scenes.length} scenes (${next.scenes.reduce((a, s) => a + s.durationSec, 0)}s): ${sceneList(next)}. Cast: ${next.bible.cast.map((c) => c.name).join(", ") || "none"}.`,
          label: `Created storyboard · ${next.scenes.length} scenes`,
          projectId: next.id,
          undoable: true,
        };
      }
      case "update_scene": {
        const i = data as ToolInput<"update_scene">;
        const next = mutate(projectId, (p) => cmd.updateScene(p, i));
        const s = next.scenes.find((x) => x.id === i.sceneId)!;
        return { ok: true, content: `OK. Updated scene ${s.id} "${s.title}".`, label: `Edited “${s.title}”`, projectId, undoable: true };
      }
      case "add_scene": {
        const i = data as ToolInput<"add_scene">;
        const next = mutate(projectId, (p) => cmd.addScene(p, i));
        return { ok: true, content: `OK. Added scene. Scenes now: ${sceneList(next)}.`, label: `Added scene “${i.title}”`, projectId, undoable: true };
      }
      case "delete_scene": {
        const i = data as ToolInput<"delete_scene">;
        const title = getProject(projectId)?.scenes.find((s) => s.id === i.sceneId)?.title ?? "scene";
        mutate(projectId, (p) => cmd.deleteScene(p, i));
        return { ok: true, content: `OK. Deleted scene ${i.sceneId}.`, label: `Removed “${title}”`, projectId, undoable: true };
      }
      case "reorder_scenes": {
        const next = mutate(projectId, (p) => cmd.reorderScenes(p, data as ToolInput<"reorder_scenes">));
        return { ok: true, content: `OK. New order: ${sceneList(next)}.`, label: "Reordered scenes", projectId, undoable: true };
      }
      case "add_character": {
        const i = data as ToolInput<"add_character">;
        mutate(projectId, (p) => cmd.addCharacter(p, i));
        return { ok: true, content: `OK. ${i.name} is in the cast and locked.`, label: `Cast: ${i.name} locked`, projectId, undoable: true };
      }
      case "update_style": {
        const i = data as ToolInput<"update_style">;
        const next = mutate(projectId, (p) => cmd.updateStyle(p, i));
        return { ok: true, content: `OK. Style is now ${next.bible.style.preset}.`, label: `Look → ${next.bible.style.preset}`, projectId, undoable: true };
      }
      case "set_project": {
        const i = data as ToolInput<"set_project">;
        // Forbidden class (PRD §10): only a person can turn kids-safe mode off.
        const { kidsSafe, ...rest } = i;
        const refused = kidsSafe === false && Boolean(getProject(projectId)?.settings.kidsSafe);
        const apply = refused ? rest : i;
        const parts = Object.entries(apply).map(([k, v]) => `${k}: ${String(v)}`);
        if (parts.length) mutate(projectId, (p) => cmd.setProject(p, apply));
        if (refused) {
          const why = `${KIDS_SAFE_REFUSAL}${parts.length ? ` Other changes applied: ${parts.join(", ")}.` : ""}`;
          return { ok: false, content: why, label: "Kids-safe mode stays on", projectId, undoable: parts.length > 0 };
        }
        return { ok: true, content: `OK. Updated ${parts.join(", ")}.`, label: parts.join(" · "), projectId, undoable: true };
      }
      case "add_text_overlay": {
        const i = data as ToolInput<"add_text_overlay">;
        mutate(projectId, (p) => cmd.addTextOverlay(p, i));
        return { ok: true, content: `OK. Added text overlay "${i.text}" at ${i.startSec}s.`, label: `Text “${i.text}”`, projectId, undoable: true };
      }
      case "set_music": {
        const i = data as ToolInput<"set_music">;
        mutate(projectId, (p) => cmd.setMusic(p, i));
        return { ok: true, content: `OK. Music ${i.enabled ? `on (${i.mood ?? "same mood"})` : "off"}.`, label: i.enabled ? `Music: ${i.mood ?? "on"}` : "Music off", projectId, undoable: true };
      }
      case "set_captions": {
        const i = data as ToolInput<"set_captions">;
        mutate(projectId, (p) => cmd.setCaptions(p, i));
        return { ok: true, content: `OK. Captions ${i.style}.`, label: i.style === "off" ? "Captions off" : `Captions: ${i.style}`, projectId, undoable: true };
      }
      case "add_workflow_node": {
        const i = data as ToolInput<"add_workflow_node">;
        let nodeId = "";
        mutate(projectId, (p) => {
          const r = cmd.addWorkflowNode(p, i);
          nodeId = r.nodeId;
          return r.project;
        });
        return { ok: true, content: `OK. Added ${i.kind} node ${nodeId}.`, label: `Canvas: + ${i.kind}`, projectId, undoable: true };
      }
      case "connect_workflow_nodes": {
        mutate(projectId, (p) => cmd.connectWorkflowNodes(p, data as ToolInput<"connect_workflow_nodes">));
        return { ok: true, content: "OK. Connected.", label: "Canvas: connected nodes", projectId, undoable: true };
      }
      case "navigate": {
        const i = data as ToolInput<"navigate">;
        const ui = useUI.getState();
        if (i.screen === "home") go("/app");
        else if (i.screen === "explore") {
          ui.set({ exploreGenre: i.genre ?? null, exploreQuery: i.query ?? "" });
          go("/explore");
        } else {
          if (!projectId) return { ok: false, content: "No project is open yet; create a storyboard first.", label: "Nothing to open yet", projectId };
          openStudio(projectId, i.screen);
        }
        return { ok: true, content: `OK. User is now on ${i.screen}${i.genre ? ` (${i.genre})` : ""}.`, label: `Opened ${i.screen}${i.genre ? ` · ${i.genre}` : ""}`, projectId };
      }
      case "remix_project": {
        const i = data as ToolInput<"remix_project">;
        const src = getProject(projectId);
        if (!src) throw new Error("Open a project to remix it.");
        const remix = cmd.remixProject(src, i, createProject({ format: src.format }));
        useProjects.getState().upsert(remix);
        openStudio(remix.id, "story");
        return {
          ok: true,
          content: `OK. Created remix project ${remix.id} "${remix.title}" with ${remix.scenes.length} scenes: ${sceneList(remix)}. The user is now in the remix; further edits apply to it.`,
          label: `Remixed → “${remix.title}”`,
          projectId: remix.id,
          undoable: false,
        };
      }
      case "estimate_cost": {
        const i = data as ToolInput<"estimate_cost">;
        const p = getProject(projectId);
        if (!p) throw new Error("No project open.");
        const e = estimate(p, i.kinds, i.sceneIds, i.tier);
        return { ok: true, content: `Estimate: ${e.lines.map((l) => `${l.label} via ${l.model} = ${l.credits} credits`).join("; ")}. Total ${e.total} credits.`, label: `Estimated ${e.total} credits`, projectId };
      }
      case "generate_assets": {
        const i = data as ToolInput<"generate_assets">;
        if (!projectId) throw new Error("No project open.");
        const r = await generate(projectId, i.kinds, { sceneIds: i.sceneIds, tier: i.tier, source: "director" });
        return { ok: r.ok || Boolean(r.declined), content: r.summary, label: r.declined ? declineLabel(r.summary, "Generation declined · 0 credits") : `Generated ${i.kinds.join(" + ")} · ${r.spent} cr`, projectId };
      }
      case "run_workflow": {
        const i = data as ToolInput<"run_workflow">;
        if (!projectId) throw new Error("No project open.");
        openStudio(projectId, "canvas");
        const r = await runWorkflow(projectId, { fromNodeId: i.fromNodeId, source: "director" });
        return { ok: r.ok || Boolean(r.declined), content: r.summary, label: r.declined ? declineLabel(r.summary, "Workflow run declined") : `Ran workflow · ${r.spent} cr`, projectId };
      }
      case "undo_last":
        // Handled by the agent loop, which knows this conversation's steps.
        return { ok: false, content: "Nothing to undo.", label: "Nothing to undo", projectId };
      case "export_video": {
        const i = data as ToolInput<"export_video">;
        if (!projectId) throw new Error("No project open.");
        openStudio(projectId, "export");
        if (i.captions !== undefined) mutate(projectId, (p) => cmd.setCaptions(p, { style: i.captions ? p.audio.captions ?? "bold-pop" : "off" }));
        const r = await exportVideo(projectId, { preset: i.preset, resolution: i.resolution ?? "1080p", source: "director" });
        return { ok: r.ok || Boolean(r.declined), content: r.summary, label: r.declined ? declineLabel(r.summary, "Export cancelled") : `Exported ${i.preset} · ${r.spent} cr`, projectId };
      }
    }
  } catch (err) {
    return { ok: false, content: err instanceof Error ? err.message : String(err), label: `Couldn't ${name.replace(/_/g, " ")}`, projectId };
  }
}
