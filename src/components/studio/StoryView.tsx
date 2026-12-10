"use client";

import { useState } from "react";
import { AlertTriangle, Clapperboard, Copy, GripVertical, Loader2, Minus, Plus, RefreshCw, Sparkles, Trash2, Wand2 } from "lucide-react";
import { Button, IconButton, Select, cn, inputCls, useCommit } from "../ui";
import { BiblePanel } from "./BiblePanel";
import { mutate } from "./Studio";
import { useAgent, sendToDirector } from "@/lib/agent/client";
import { useUI } from "@/lib/store";
import { addScene, deleteScene, duplicateScene, moveScene, setProject, updateScene } from "@/lib/commands";
import { generate, planGeneration } from "@/lib/generation";
import { CAMERAS, SHOTS, TRANSITIONS, type Project, type Scene } from "@/lib/types";
import { sceneStart } from "@/lib/project";
import type { ToolInput } from "@/lib/agent/tools";

export function StoryView({ project }: { project: Project }) {
  const busyDirector = useAgent((s) => s.busyKey !== null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const total = project.scenes.reduce((a, s) => a + s.durationSec, 0);
  const logline = useCommit(project.logline, (v) => mutate(project.id, (p) => setProject(p, { logline: v })), { allowEmpty: true, multiline: true });

  const onDrop = () => {
    if (dragId !== null && dropAt !== null) {
      const from = project.scenes.findIndex((s) => s.id === dragId);
      const to = dropAt > from ? dropAt - 1 : dropAt;
      if (to !== from) mutate(project.id, (p) => moveScene(p, dragId, to));
    }
    setDragId(null);
    setDropAt(null);
  };

  return (
    <div className="flex h-full">
      <div className="h-full min-w-0 flex-1 overflow-y-auto scroll-thin">
        <div className="mx-auto max-w-[880px] px-8 pb-32 pt-8">
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Logline</div>
              <textarea {...logline} rows={1} placeholder="One sentence: who wants what, and what stands in the way?" className="mt-1 w-full resize-none bg-transparent font-display text-[26px] leading-snug text-fog-50 outline-none placeholder:text-fog-600 [field-sizing:content]" />
            </div>
            <div className="shrink-0 pt-5 text-right text-[12px] text-fog-500">
              <div>
                <span className="font-mono text-fog-200">{project.scenes.length}</span> scenes · <span className="font-mono text-fog-200">{Math.round(total)}s</span>
              </div>
              <div className="mt-0.5">{project.bible.cast.length ? `${project.bible.cast.length} locked character${project.bible.cast.length > 1 ? "s" : ""}` : "No cast yet"}</div>
            </div>
          </div>

          {project.scenes.length === 0 ? (
            busyDirector ? <PlanningSkeleton /> : <EmptyStory project={project} />
          ) : (
            <ol className="mt-6" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
              {project.scenes.map((s, i) => (
                <li key={s.id}>
                  <InsertBar active={dragId !== null && dropAt === i} onAdd={() => mutate(project.id, (p) => addScene(p, { title: "New scene", narration: "", visual: "Describe what the camera sees", afterSceneId: project.scenes[i - 1]?.id ?? undefined, durationSec: 3 }))} hidden={i === 0} />
                  <SceneCard
                    project={project}
                    scene={s}
                    index={i}
                    dragging={dragId === s.id}
                    onDragStart={() => setDragId(s.id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setDropAt(null);
                    }}
                    onDragOverCard={(after) => dragId && setDropAt(after ? i + 1 : i)}
                  />
                </li>
              ))}
              <InsertBar
                active={dragId !== null && dropAt === project.scenes.length}
                always
                onAdd={() => mutate(project.id, (p) => addScene(p, { title: "New scene", narration: "", visual: "Describe what the camera sees", durationSec: 3 }))}
              />
            </ol>
          )}
        </div>
      </div>
      <BiblePanel project={project} />
    </div>
  );
}

function InsertBar({ active, onAdd, hidden, always }: { active: boolean; onAdd: () => void; hidden?: boolean; always?: boolean }) {
  return (
    <div className={cn("group relative flex items-center justify-center", always ? "h-14" : "h-5")}>
      <div className={cn("absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full transition-colors", active ? "bg-violet" : "bg-transparent")} />
      {!hidden && (
        <button
          onClick={onAdd}
          className={cn(
            "relative z-10 inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-ink-850 px-2.5 py-0.5 text-[11.5px] text-fog-400 transition-opacity hover:text-fog-50",
            always ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100",
          )}
        >
          <Plus className="h-3 w-3" /> {always ? "Add scene" : "Insert"}
        </button>
      )}
    </div>
  );
}

function SceneCard({ project, scene, index, dragging, onDragStart, onDragEnd, onDragOverCard }: { project: Project; scene: Scene; index: number; dragging: boolean; onDragStart: () => void; onDragEnd: () => void; onDragOverCard: (after: boolean) => void }) {
  const selected = useUI((s) => s.selection.sceneId === scene.id);
  const select = () => useUI.getState().select({ sceneId: scene.id });
  const up = (patch: Omit<ToolInput<"update_scene">, "sceneId">) => mutate(project.id, (p) => updateScene(p, { sceneId: scene.id, ...patch }));
  const title = useCommit(scene.title, (v) => up({ title: v.slice(0, 80) }));
  const narration = useCommit(scene.narration, (v) => up({ narration: v.slice(0, 400) }), { allowEmpty: true, multiline: true });
  const visual = useCommit(scene.visual, (v) => up({ visual: v.slice(0, 400) }), { multiline: true });
  const [draggable, setDraggable] = useState(false);
  const busy = scene.status === "generating" || scene.status === "queued";
  const portrait = project.aspect === "9:16";
  const castNames = (ids: string[]) => ids.map((id) => project.bible.cast.find((c) => c.id === id)?.name).filter((x): x is string => !!x);
  const kfCost = planGeneration(project, ["image"], [scene.id]).total;
  const vidCost = planGeneration(project, ["video"], [scene.id]).total;
  const stale = scene.keyframe && scene.status === "draft";

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", scene.id);
        onDragStart();
      }}
      onDragEnd={() => {
        setDraggable(false);
        onDragEnd();
      }}
      onDragOver={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onDragOverCard(e.clientY > r.top + r.height / 2);
      }}
      onClick={select}
      className={cn(
        "group/card relative flex gap-4 rounded-2xl border bg-ink-850/70 p-3 transition-all",
        selected ? "border-violet/50 shadow-[0_0_0_3px_rgba(139,124,255,0.12)]" : "border-white/[0.06] hover:border-white/[0.12]",
        dragging && "opacity-40",
      )}
    >
      <button
        aria-label={`Drag to reorder scene ${index + 1}`}
        onMouseDown={() => setDraggable(true)}
        onMouseUp={() => setDraggable(false)}
        className="absolute -left-7 top-1/2 grid h-8 w-6 -translate-y-1/2 cursor-grab place-items-center rounded text-fog-600 opacity-0 transition-opacity hover:text-fog-200 group-hover/card:opacity-100 active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      {/* Thumbnail */}
      <div className={cn("relative shrink-0 overflow-hidden rounded-xl bg-ink-800", portrait ? "h-[200px] w-[113px]" : project.aspect === "1:1" ? "h-[160px] w-[160px]" : "h-[124px] w-[220px]")}>
        {scene.keyframe ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={scene.keyframe.url} alt={`Keyframe for ${scene.title}`} className={cn("h-full w-full object-cover", scene.clip && "animate-kenburns", stale && "opacity-50 grayscale-[40%]")} />
        ) : (
          <div className="flex h-full w-full flex-col justify-end p-2.5" style={{ background: `linear-gradient(160deg, ${project.bible.style.palette[0]}, ${project.bible.style.palette[1]} 70%, ${project.bible.style.palette[2]} 140%)` }}>
            <span className="text-[10.5px] leading-snug text-white/70">Not generated yet</span>
          </div>
        )}
        {busy && (
          <div className="shimmer absolute inset-0 grid place-items-center bg-black/40">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2 py-1 text-[11px] text-fog-100">
              <Loader2 className="h-3 w-3 animate-spin" /> {scene.status === "queued" ? "Queued" : "Generating"}
            </span>
          </div>
        )}
        {scene.status === "failed" && (
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-md bg-danger/90 px-1.5 py-1 text-[10.5px] text-white">
            <AlertTriangle className="h-3 w-3" /> Failed · refunded
          </div>
        )}
        <div className="absolute left-1.5 top-1.5 flex gap-1">
          <span className="rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10.5px] text-fog-100">{String(index + 1).padStart(2, "0")}</span>
          {scene.clip && <span className="rounded-md bg-mint/80 px-1.5 py-0.5 text-[10px] font-semibold text-ink-950">VIDEO</span>}
          {scene.keyframe?.demo && <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-fog-300" title="Demo provider: placeholder art. Add FAL_KEY for real models.">demo</span>}
        </div>
        {!busy && (
          <div className="absolute inset-x-1.5 bottom-1.5 flex flex-col gap-1 opacity-0 transition-opacity group-hover/card:opacity-100">
            <button
              onClick={(e) => {
                e.stopPropagation();
                void generate(project.id, ["image"], { sceneIds: [scene.id], source: "user" });
              }}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-black/70 px-2 py-1 text-[11px] text-fog-50 backdrop-blur hover:bg-black/90"
            >
              {scene.keyframe ? <RefreshCw className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
              {scene.keyframe ? "Redo" : "Keyframe"} · {kfCost}
            </button>
            {scene.keyframe && !scene.clip && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void generate(project.id, ["video"], { sceneIds: [scene.id], source: "user" });
                }}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-brand px-2 py-1 text-[11px] font-medium text-white hover:brightness-110"
              >
                <Clapperboard className="h-3 w-3" /> Animate · {vidCost}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Fields */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <input {...title} className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-[15px] font-semibold text-fog-50 outline-none hover:bg-white/[0.03] focus:bg-white/[0.05]" aria-label="Scene title" />
          <span className="shrink-0 font-mono text-[11px] text-fog-600" title="Starts at">at {sceneStart(project, scene.id).toFixed(1)}s</span>
          <div className="flex shrink-0 items-center rounded-lg border border-white/[0.06]" onClick={(e) => e.stopPropagation()}>
            <IconButton label="Shorter" className="h-7 w-7" onClick={() => up({ durationSec: scene.durationSec - 0.5 })} disabled={scene.durationSec <= 1}>
              <Minus className="h-3 w-3" />
            </IconButton>
            <span className="w-9 text-center font-mono text-[12px] text-fog-100">{scene.durationSec}s</span>
            <IconButton label="Longer" className="h-7 w-7" onClick={() => up({ durationSec: scene.durationSec + 0.5 })} disabled={scene.durationSec >= 15}>
              <Plus className="h-3 w-3" />
            </IconButton>
          </div>
        </div>
        <label className="mt-2 block">
          <span className="px-1 text-[10.5px] font-semibold uppercase tracking-wider text-fog-600">Voiceover / dialogue</span>
          <textarea {...narration} rows={1} placeholder="Silent scene (music only)" className="mt-0.5 block w-full resize-none rounded-md bg-transparent px-1 py-0.5 text-[14px] leading-relaxed text-fog-100 outline-none [field-sizing:content] placeholder:text-fog-600 hover:bg-white/[0.03] focus:bg-white/[0.05]" />
        </label>
        <label className="mt-1.5 block">
          <span className="px-1 text-[10.5px] font-semibold uppercase tracking-wider text-fog-600">What we see</span>
          <textarea {...visual} rows={1} className="mt-0.5 block w-full resize-none rounded-md bg-transparent px-1 py-0.5 text-[13px] leading-relaxed text-fog-400 outline-none [field-sizing:content] hover:bg-white/[0.03] focus:bg-white/[0.05]" />
        </label>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Select value={scene.shot} options={SHOTS} onChange={(v) => up({ shot: v })} className="h-7 w-auto text-[12px]" />
          <Select value={scene.camera} options={CAMERAS} onChange={(v) => up({ camera: v })} className="h-7 w-auto text-[12px]" />
          {index > 0 && <Select value={scene.transition} options={TRANSITIONS.map((t) => ({ value: t, label: `${t} in` }))} onChange={(v) => up({ transition: v })} className="h-7 w-auto text-[12px]" />}
          {project.bible.cast.map((c) => {
            const on = scene.characterIds.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => up({ characters: on ? castNames(scene.characterIds.filter((x) => x !== c.id)) : castNames([...scene.characterIds, c.id]) })}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors", on ? "border-white/15 bg-white/[0.07] text-fog-50" : "border-dashed border-white/[0.08] text-fog-600 hover:text-fog-300")}
                title={on ? `Remove ${c.name} from this scene` : `Add ${c.name} to this scene`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: on ? c.color : "transparent", border: `1px solid ${c.color}` }} />
                {c.name}
              </button>
            );
          })}
          <div className="ml-auto flex items-center opacity-60 transition-opacity group-hover/card:opacity-100">
            <IconButton label="Ask the Director to improve this scene" onClick={() => void sendToDirector(`Improve scene ${index + 1} ("${scene.title}"): make it more vivid and specific.`, { screen: "studio/story", projectId: project.id })}>
              <Wand2 className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton label="Duplicate scene" onClick={() => mutate(project.id, (p) => duplicateScene(p, scene.id))}>
              <Copy className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton label="Delete scene" onClick={() => mutate(project.id, (p) => deleteScene(p, { sceneId: scene.id }))} className="hover:text-danger">
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlanningSkeleton() {
  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-center gap-2 text-[13px] text-fog-400">
        <Loader2 className="h-4 w-4 animate-spin text-violet" /> The Director is planning your scenes…
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-4 rounded-2xl border border-white/[0.05] bg-ink-850/60 p-3" style={{ opacity: 1 - i * 0.25 }}>
          <div className="shimmer h-[124px] w-[220px] rounded-xl bg-ink-800" />
          <div className="flex-1 space-y-3 pt-1">
            <div className="shimmer h-4 w-1/3 rounded bg-ink-800" />
            <div className="shimmer h-3 w-11/12 rounded bg-ink-800" />
            <div className="shimmer h-3 w-3/4 rounded bg-ink-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyStory({ project }: { project: Project }) {
  const [idea, setIdea] = useState("");
  const send = (t: string) => t.trim() && void sendToDirector(t.trim(), { screen: "studio/story", projectId: project.id });
  return (
    <div className="mt-12 rounded-3xl border border-dashed border-white/[0.1] p-10 text-center">
      <div className="font-display text-[34px] leading-tight text-fog-50">What&apos;s this video about?</div>
      <p className="mx-auto mt-2 max-w-[460px] text-[14px] text-fog-400">Tell the Director in a sentence and it will write the scenes, cast and look. Or add scenes yourself.</p>
      <div className="mx-auto mt-6 flex max-w-[560px] gap-2">
        <input value={idea} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send(idea)} placeholder="A 30-second story about a robot who learns to paint" className={cn(inputCls, "h-11 rounded-xl")} />
        <Button variant="primary" className="h-11" onClick={() => send(idea)} disabled={!idea.trim()}>
          Plan it
        </Button>
      </div>
      <button onClick={() => mutate(project.id, (p) => addScene(p, { title: "Opening", narration: "", visual: "Describe what the camera sees", durationSec: 3 }))} className="mt-4 text-[13px] text-fog-500 underline-offset-4 hover:text-fog-200 hover:underline">
        or start with a blank scene
      </button>
    </div>
  );
}
