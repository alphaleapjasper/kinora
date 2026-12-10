"use client";

import { HistoryButton } from "../account/AccountUI";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "zustand";
import { BookOpen, ChevronDown, Clapperboard, Loader2, Redo2, Send, SlidersHorizontal, Sparkles, Undo2, Workflow, Film } from "lucide-react";
import { Badge, Button, Credits, IconButton, Segmented, cn, useCommit } from "../ui";
import { StoryView } from "./StoryView";
import { CanvasView } from "./CanvasView";
import { EditView } from "./EditView";
import { ExportView } from "./ExportView";
import { redo, undo, useProjects, useUI } from "@/lib/store";
import { FORMAT_META } from "@/lib/project";
import { fullProductionEstimate } from "@/lib/cost";
import { generate, planGeneration } from "@/lib/generation";
import { setProject } from "@/lib/commands";
import type { Aspect, Project, StudioTab, Tier } from "@/lib/types";

const TABS: { id: StudioTab; label: string; icon: typeof BookOpen; hint: string }[] = [
  { id: "story", label: "Story", icon: BookOpen, hint: "Scenes, cast and look" },
  { id: "canvas", label: "Canvas", icon: Workflow, hint: "Drag-and-drop workflow" },
  { id: "edit", label: "Edit", icon: Film, hint: "Timeline editor and preview" },
  { id: "export", label: "Export", icon: Send, hint: "Render and publish" },
];

export function mutate(id: string, fn: (p: Project) => Project) {
  useProjects.getState().update(id, fn);
}

export function Studio({ id }: { id: string }) {
  const project = useProjects((s) => s.projects[id]);
  const tab = useUI((s) => s.tab);
  const set = useUI((s) => s.set);

  useEffect(() => {
    if (useUI.getState().currentProjectId !== id) set({ currentProjectId: id, selection: {} });
  }, [id, set]);
  // A selection belongs to one view (a node on Canvas isn't a clip in Edit).
  useEffect(() => useUI.getState().select({}), [tab]);

  if (!project) {
    return (
      <div className="grid h-full place-items-center">
        <div className="text-center">
          <div className="font-display text-4xl text-fog-100">This project isn&apos;t here</div>
          <p className="mt-2 text-sm text-fog-500">Projects are saved in this browser. It may have been deleted, or made on another device.</p>
          <Link href="/app" className="mt-6 inline-block">
            <Button variant="primary">Start something new</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar project={project} />
      <div className="relative min-h-0 flex-1">
        {tab === "story" && <StoryView project={project} />}
        {tab === "canvas" && <CanvasView project={project} />}
        {tab === "edit" && <EditView project={project} />}
        {tab === "export" && <ExportView project={project} />}
      </div>
    </div>
  );
}

function TopBar({ project }: { project: Project }) {
  const tab = useUI((s) => s.tab);
  const set = useUI((s) => s.set);
  const canUndo = useStore(useProjects.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useProjects.temporal, (s) => s.futureStates.length > 0);
  const full = useMemo(() => fullProductionEstimate(project), [project]);
  const busy = project.scenes.some((s) => s.status === "generating" || s.status === "queued");
  const titleField = useCommit(project.title, (v) => mutate(project.id, (p) => setProject(p, { title: v.trim() })));

  const missingKf = project.scenes.filter((s) => !s.keyframe).map((s) => s.id);
  const missingClip = project.scenes.filter((s) => !s.clip).map((s) => s.id);
  const next: { label: string; cost: number; run: () => void; icon: typeof Sparkles } | null = !project.scenes.length
    ? null
    : missingKf.length
      ? { label: missingKf.length === project.scenes.length ? "Preview keyframes" : `Preview ${missingKf.length} keyframe${missingKf.length > 1 ? "s" : ""}`, cost: planGeneration(project, ["image"], missingKf).total, run: () => void generate(project.id, ["image"], { sceneIds: missingKf, source: "user" }), icon: Sparkles }
      : missingClip.length
        ? { label: missingClip.length === project.scenes.length ? "Make video" : `Animate ${missingClip.length} shot${missingClip.length > 1 ? "s" : ""}`, cost: planGeneration(project, ["video"], missingClip).total, run: () => void generate(project.id, ["video"], { sceneIds: missingClip, source: "user" }), icon: Clapperboard }
        : { label: "Export", cost: 0, run: () => set({ tab: "export" }), icon: Send };

  return (
    <header className="@container relative z-10 flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.05] bg-ink-900/60 px-3 backdrop-blur">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 @max-[820px]:hidden">
        <input
          {...titleField}
          maxLength={80}
          className="w-full max-w-[220px] min-w-[80px] truncate rounded-md bg-transparent px-1.5 py-1 text-[15px] font-semibold text-fog-50 outline-none hover:bg-white/[0.04] focus:bg-white/[0.06]"
          aria-label="Project title"
        />
        <Badge className="shrink-0 @max-[1080px]:hidden">{FORMAT_META[project.format].label}</Badge>
      </div>

      <nav className="flex shrink-0 items-center gap-0.5 rounded-xl border border-white/[0.06] bg-ink-850 p-1" aria-label="Studio views">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => set({ tab: t.id })}
            title={t.hint}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn("flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors", tab === t.id ? "bg-white/[0.09] text-fog-50 shadow-sm" : "text-fog-400 hover:text-fog-100")}
          >
            <t.icon className={cn("h-3.5 w-3.5", tab === t.id && "text-ember")} />
            <span className="@max-[640px]:sr-only">{t.label}</span>
          </button>
        ))}
      </nav>

      <div className="flex flex-1 items-center justify-end gap-1.5">
        <HistoryButton projectId={project.id} />
        <SetupMenu project={project} fullTotal={full.total} fullLines={full.lines} />
        <IconButton label="Undo (⌘Z)" onClick={() => undo()} disabled={!canUndo}>
          <Undo2 className="h-4 w-4" />
        </IconButton>
        <IconButton label="Redo (⇧⌘Z)" onClick={() => redo()} disabled={!canRedo}>
          <Redo2 className="h-4 w-4" />
        </IconButton>
        {next && (
          <Button variant="primary" size="sm" onClick={next.run} disabled={busy} className="shrink-0">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <next.icon className="h-3.5 w-3.5" />}
            {busy ? "Generating…" : next.label}
            {!busy && next.cost > 0 && <span className="rounded-md bg-black/20 px-1.5 py-0.5 font-mono text-[11px]">{next.cost}</span>}
          </Button>
        )}
      </div>
    </header>
  );
}

const TIER_LABEL: Record<Tier, string> = { draft: "Draft", balanced: "Balanced", cinematic: "Cinematic" };

function SetupMenu({ project, fullTotal, fullLines }: { project: Project; fullTotal: number; fullLines: { label: string; model: string; credits: number }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.07] px-2.5 text-[12.5px] text-fog-200 transition-colors hover:border-white/15 hover:bg-white/[0.03]"
        title="Aspect ratio, quality and cost"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-fog-500" />
        <span className="font-mono text-[11.5px]">{project.aspect}</span>
        <span className="text-fog-600">·</span>
        <span>{TIER_LABEL[project.settings.tier]}</span>
        <ChevronDown className="h-3 w-3 text-fog-500" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute right-0 top-10 z-50 w-[310px] rounded-2xl border border-white/[0.08] bg-ink-800 p-4 shadow-2xl shadow-black/60">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Aspect ratio</div>
            <Segmented<Aspect>
              className="mt-1.5 flex w-full [&>button]:flex-1"
              value={project.aspect}
              onChange={(v) => mutate(project.id, (p) => setProject(p, { aspect: v }))}
              options={[
                { value: "9:16", label: "9:16 vertical", title: "TikTok, Reels, Shorts" },
                { value: "16:9", label: "16:9 wide", title: "YouTube" },
                { value: "1:1", label: "1:1", title: "Feeds" },
              ]}
            />
            <div className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-fog-500">Quality</div>
            <Segmented<Tier>
              className="mt-1.5 flex w-full [&>button]:flex-1"
              value={project.settings.tier}
              onChange={(v) => mutate(project.id, (p) => setProject(p, { tier: v }))}
              options={[
                { value: "draft", label: "Draft", title: "Fast and cheap for iterating" },
                { value: "balanced", label: "Balanced", title: "Best value. The router picks per shot" },
                { value: "cinematic", label: "Cinematic", title: "Top models for final renders" },
              ]}
            />
            <p className="mt-1.5 text-[11.5px] leading-snug text-fog-500">
              {project.settings.tier === "draft" ? "Fast, cheap models for trying ideas." : project.settings.tier === "balanced" ? "The router picks the best-value model for each shot." : "Top models for the final cut. Costs more."}
            </p>
            <div className="mt-4 rounded-xl bg-ink-900 p-3">
              <div className="flex items-center justify-between text-[12px] text-fog-300">
                <span>Whole film at this quality</span>
                <Credits value={fullTotal} className="text-fog-50" />
              </div>
              <div className="mt-1.5 space-y-0.5">
                {fullLines.map((l) => (
                  <div key={l.label + l.model} className="flex justify-between gap-2 text-[11px] text-fog-500">
                    <span className="truncate">
                      {l.label} · {l.model}
                    </span>
                    <span className="font-mono">{l.credits}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
