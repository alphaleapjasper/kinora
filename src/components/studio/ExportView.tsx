"use client";

import { useState } from "react";
import { BadgeCheck, Baby, Check, CircleAlert, Download, FileJson, Image as ImageIcon, Info, Loader2, Lock, MonitorPlay, Smartphone, Square } from "lucide-react";
import { Badge, Button, Credits, Toggle, cn } from "../ui";
import { mutate } from "./Studio";
import { projectCover } from "../Poster";
import { setCaptions, setProject } from "@/lib/commands";
import { RENDER_COST } from "@/lib/cost";
import { exportVideo } from "@/lib/generation";
import { useUI } from "@/lib/store";
import type { Aspect, Project } from "@/lib/types";

const PRESETS: { id: "vertical" | "landscape" | "square"; aspect: Aspect; title: string; where: string; icon: typeof Smartphone }[] = [
  { id: "vertical", aspect: "9:16", title: "Vertical", where: "TikTok · Reels · Shorts", icon: Smartphone },
  { id: "landscape", aspect: "16:9", title: "Landscape", where: "YouTube · websites", icon: MonitorPlay },
  { id: "square", aspect: "1:1", title: "Square", where: "Feeds · ads", icon: Square },
];

function download(name: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}

export function ExportView({ project }: { project: Project }) {
  const job = useUI((s) => (s.renderJob?.projectId === project.id ? s.renderJob : null));
  const [resolution, setResolution] = useState<"720p" | "1080p" | "4k">("1080p");
  const preset = PRESETS.find((p) => p.aspect === project.aspect) ?? PRESETS[0];
  const n = project.scenes.length;
  const kf = project.scenes.filter((s) => s.keyframe).length;
  const clips = project.scenes.filter((s) => s.clip).length;
  const narrated = project.scenes.filter((s) => s.narration.trim()).length;
  const voiced = project.scenes.filter((s) => s.voice).length;
  const rendering = job && !job.done;
  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kinora";

  const checks = [
    { ok: n > 0, label: `${n} scene${n === 1 ? "" : "s"} planned`, hint: n ? undefined : "Write a storyboard first" },
    { ok: kf === n && n > 0, warn: kf < n, label: `${kf}/${n} keyframes`, hint: kf < n ? "Scenes without a keyframe render as title cards" : undefined },
    { ok: clips === n && n > 0, warn: clips < n, label: `${clips}/${n} animated shots`, hint: clips < n ? "Stills get a gentle camera move instead of full video" : undefined },
    ...(project.audio.voiceover ? [{ ok: voiced >= narrated, warn: voiced < narrated, label: `${voiced}/${narrated} voice lines`, hint: voiced < narrated ? "Missing lines are silent; captions still show" : undefined }] : []),
    ...(project.audio.music ? [{ ok: !!project.audio.music.asset, warn: !project.audio.music.asset, label: project.audio.music.asset ? "Music ready" : "Music not generated", hint: project.audio.music.asset ? undefined : "Exports without music" }] : []),
  ];

  return (
    <div className="h-full overflow-y-auto scroll-thin">
      <div className="mx-auto grid max-w-[1080px] gap-10 px-8 pb-24 pt-10 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div>
          <h1 className="font-display text-[44px] leading-none text-fog-50">Export</h1>
          <p className="mt-2 text-[14px] text-fog-400">Render your film with captions, sound and Content Credentials, ready to post.</p>

          <div className="mt-8 flex gap-6">
            <div className={cn("relative shrink-0 overflow-hidden rounded-2xl bg-ink-800 shadow-2xl shadow-black/50 ring-1 ring-white/[0.06]", project.aspect === "9:16" ? "h-[360px] w-[203px]" : project.aspect === "1:1" ? "h-[280px] w-[280px]" : "h-[214px] w-[380px]")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={projectCover(project)} alt="" className="h-full w-full object-cover" />
              <span className="absolute right-2 top-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white/80">AI-generated</span>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                <div className="truncate text-[13px] font-semibold text-white">{project.title}</div>
                <div className="text-[11px] text-white/60">
                  {Math.round(project.scenes.reduce((a, s) => a + s.durationSec, 0))}s · {project.aspect}
                </div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Readiness</div>
              <ul className="mt-2 space-y-2">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-start gap-2 text-[13px]">
                    {c.ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint" /> : <CircleAlert className={cn("mt-0.5 h-4 w-4 shrink-0", "warn" in c && c.warn ? "text-amber" : "text-danger")} />}
                    <span>
                      <span className="text-fog-100">{c.label}</span>
                      {c.hint && <span className="block text-[12px] text-fog-500">{c.hint}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-white/[0.06] bg-ink-850/60 p-5">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-fog-50">
              <BadgeCheck className="h-4.5 w-4.5 text-mint" /> Transparency built in
            </div>
            <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-fog-400">
              <li>
                <span className="text-fog-200">Content Credentials (C2PA)</span> are signed into every file: which AI models made which shots, and when it was edited. Viewers and platforms can verify it.
              </li>
              <li>
                <span className="text-fog-200">An “AI-generated” label</span> sits in the corner of every frame. This meets the EU AI Act transparency rules that apply from August 2026.
              </li>
              <li>
                <span className="text-fog-200">When you post,</span> switch on the platform&apos;s own label as well: TikTok&apos;s “AI-generated content”, YouTube&apos;s “altered or synthetic content”, and Meta&apos;s “AI info”.
              </li>
            </ul>
          </div>

          {project.settings.kidsSafe && (
            <div className="mt-4 flex gap-3 rounded-2xl border border-amber/25 bg-amber/[0.06] p-4 text-[13px] leading-relaxed text-fog-300">
              <Baby className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
              <div>
                <div className="font-semibold text-fog-50">Made for kids</div>
                On YouTube, set the audience to <em>“Yes, it’s made for kids”</em>. Comments and personalised ads switch off, as COPPA requires. Kids-safe mode kept every prompt gentle and every voice friendly.
              </div>
            </div>
          )}
        </div>

        <aside className="lg:pt-[92px]">
          <div className="rounded-2xl border border-white/[0.07] bg-ink-850 p-5 shadow-xl shadow-black/30">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Format</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => p.aspect !== project.aspect && mutate(project.id, (x) => setProject(x, { aspect: p.aspect }))}
                  aria-pressed={preset.id === p.id}
                  className={cn("rounded-xl border p-2.5 text-left transition-colors", preset.id === p.id ? "border-violet/60 bg-violet/10" : "border-white/[0.07] hover:border-white/20")}
                >
                  <p.icon className={cn("h-4 w-4", preset.id === p.id ? "text-violet" : "text-fog-500")} />
                  <div className="mt-1.5 text-[12.5px] font-semibold text-fog-50">{p.title}</div>
                  <div className="text-[10.5px] leading-tight text-fog-500">{p.where}</div>
                </button>
              ))}
            </div>

            <div className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-fog-500">Resolution</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["720p", "1080p", "4k"] as const).map((r) => (
                <button key={r} onClick={() => setResolution(r)} aria-pressed={resolution === r} className={cn("rounded-xl border px-3 py-2 text-left transition-colors", resolution === r ? "border-violet/60 bg-violet/10" : "border-white/[0.07] hover:border-white/20")}>
                  <div className="text-[13px] font-semibold uppercase text-fog-50">{r}</div>
                  <div className="text-[11px] text-fog-500">{RENDER_COST[r]} credits</div>
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[13px] text-fog-100">Burn in captions</div>
                  <div className="text-[11.5px] text-fog-500">{project.audio.captions ? `${project.audio.captions.replace("-", " ")} style` : "85% of social video is watched muted"}</div>
                </div>
                <Toggle checked={!!project.audio.captions} onChange={(v) => mutate(project.id, (p) => setCaptions(p, { style: v ? "bold-pop" : "off" }))} label="Burn in captions" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-[13px] text-fog-100">
                    Content Credentials <Lock className="h-3 w-3 text-fog-500" />
                  </div>
                  <div className="text-[11.5px] text-fog-500">Always on, signed C2PA manifest</div>
                </div>
                <Toggle checked onChange={() => undefined} label="Content Credentials" disabled />
              </div>
            </div>

            <Button variant="primary" size="lg" className="mt-6 w-full" disabled={!n || !!rendering} onClick={() => void exportVideo(project.id, { preset: preset.id, resolution, source: "user" })}>
              {rendering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {rendering ? "Rendering…" : "Render video"}
              {!rendering && <Credits value={RENDER_COST[resolution]} className="rounded-md bg-black/20 px-1.5 py-0.5 text-[12px]" />}
            </Button>

            {job && (
              <div className="mt-4 rounded-xl border border-white/[0.06] bg-ink-900 p-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className={job.done ? "text-mint" : "text-fog-300"}>{job.done ? "Ready" : job.stage}</span>
                  <span className="font-mono text-fog-500">{Math.round(job.progress * 100)}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-brand transition-[width] duration-200" style={{ width: `${job.progress * 100}%` }} />
                </div>
                {job.done && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] text-fog-400">
                      <Badge tone="mint">C2PA signed</Badge>
                      <span>
                        {job.preset} · {job.resolution}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="sm" onClick={() => download(`${slug}.kinora.json`, URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" })))}>
                        <FileJson className="h-3.5 w-3.5" /> Project file
                      </Button>
                      <Button size="sm" onClick={() => download(`${slug}-poster.svg`, projectCover(project))}>
                        <ImageIcon className="h-3.5 w-3.5" /> Poster frame
                      </Button>
                    </div>
                    <div className="flex gap-2 rounded-lg bg-white/[0.03] p-2 text-[11.5px] leading-snug text-fog-500">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      This prototype simulates the render farm. The MP4 is encoded by the Remotion render service in production (see the technical design).
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
