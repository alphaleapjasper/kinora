"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { Captions, ChevronLeft, ChevronRight, Copy, Mic, Music, Pause, Play, Plus, Scissors, Trash2, Type, Video, ZoomIn, ZoomOut, Clapperboard, Sparkles } from "lucide-react";
import { Button, IconButton, Kbd, Select, Toggle, cn, fmtTime, inputCls, useCommit } from "../ui";
import { mutate } from "./Studio";
import { KinoraComposition, compositionSize, framesFor } from "../video/KinoraComposition";
import { addTextOverlay, deleteOverlay, deleteScene, duplicateScene, moveScene, setCaptions, setMusic, setProject, splitScene, updateOverlay, updateScene } from "@/lib/commands";
import { generate } from "@/lib/generation";
import { useUI } from "@/lib/store";
import { CAMERAS, CAPTION_STYLES, TRANSITIONS, type CaptionStyle, type Project, type Scene, type TextOverlay } from "@/lib/types";

const LABEL_W = 92;

export function EditView({ project }: { project: Project }) {
  const playerRef = useRef<PlayerRef>(null);
  const [playing, setPlaying] = useState(false);
  const [pxPerSec, setPxPerSec] = useState(56);
  const seekRequest = useUI((s) => s.seekRequest);
  const selection = useUI((s) => s.selection);
  const size = compositionSize(project.aspect);
  const duration = project.scenes.reduce((a, s) => a + s.durationSec, 0);
  const frames = framesFor(project);
  const inputProps = useMemo(() => ({ project }), [project]);

  // Player → store
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    const onFrame = (e: { detail: { frame: number } }) => useUI.getState().set({ playheadSec: e.detail.frame / project.fps });
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    p.addEventListener("frameupdate", onFrame);
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onPause);
    p.addEventListener("ended", onPause);
    return () => {
      p.removeEventListener("frameupdate", onFrame);
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onPause);
      p.removeEventListener("ended", onPause);
    };
  }, [project.fps]);

  // Store → player (seek requests from timeline or Director)
  useEffect(() => {
    if (!seekRequest) return;
    playerRef.current?.seekTo(Math.min(frames - 1, Math.max(0, Math.round(seekRequest.sec * project.fps))));
  }, [seekRequest, frames, project.fps]);

  const seek = useCallback((sec: number) => useUI.getState().seek(Math.max(0, Math.min(duration, sec))), [duration]);

  const sceneAt = useCallback(
    (sec: number) => {
      let t = 0;
      for (const s of project.scenes) {
        if (sec < t + s.durationSec) return { scene: s, start: t };
        t += s.durationSec;
      }
      const last = project.scenes[project.scenes.length - 1];
      return last ? { scene: last, start: duration - last.durationSec } : null;
    },
    [project.scenes, duration],
  );

  const split = useCallback(() => {
    const at = useUI.getState().playheadSec;
    const hit = sceneAt(at);
    if (!hit) return;
    const rel = Math.round((at - hit.start) * 2) / 2;
    if (rel <= 0.5 || rel >= hit.scene.durationSec - 0.5) {
      useUI.getState().toast({ tone: "info", title: "Move the playhead inside a clip", body: "Each part needs at least half a second." });
      return;
    }
    mutate(project.id, (p) => splitScene(p, hit.scene.id, rel));
  }, [project.id, sceneAt]);

  const addText = () => {
    const at = Math.min(Math.max(0, duration - 1), useUI.getState().playheadSec);
    let newId: string | undefined;
    mutate(project.id, (p) => {
      const next = addTextOverlay(p, { text: "Your headline", startSec: Math.round(at * 2) / 2, durationSec: 2.5, position: "center", style: "headline" });
      newId = next.overlays[next.overlays.length - 1]?.id;
      return next;
    });
    if (newId) useUI.getState().select({ overlayId: newId });
  };

  const jump = (dir: -1 | 1) => {
    const at = useUI.getState().playheadSec;
    let t = 0;
    const starts = project.scenes.map((s) => {
      const st = t;
      t += s.durationSec;
      return st;
    });
    const target = dir > 0 ? starts.find((s) => s > at + 0.05) : [...starts].reverse().find((s) => s < at - 0.05);
    seek(target ?? (dir > 0 ? duration : 0));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) return;
      if (e.key === " ") {
        e.preventDefault();
        playerRef.current?.toggle();
      } else if (e.key.toLowerCase() === "s" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        split();
      } else if ((e.key === "Delete" || e.key === "Backspace") && !e.metaKey) {
        const sel = useUI.getState().selection;
        if (sel.overlayId) mutate(project.id, (p) => deleteOverlay(p, sel.overlayId!));
        else if (sel.sceneId) mutate(project.id, (p) => deleteScene(p, { sceneId: sel.sceneId! }));
        else return;
        e.preventDefault();
        useUI.getState().select({});
      } else if (e.key === "ArrowLeft") jump(-1);
      else if (e.key === "ArrowRight") jump(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!project.scenes.length) {
    return (
      <div className="grid h-full place-items-center">
        <div className="text-center">
          <div className="font-display text-3xl text-fog-100">Nothing on the timeline yet</div>
          <p className="mt-2 text-sm text-fog-500">Plan your scenes in Story first, or ask the Director.</p>
          <Button className="mt-5" onClick={() => useUI.getState().set({ tab: "story" })}>
            Go to Story
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.03),transparent_70%)] p-5">
          <div className="relative h-full max-h-full overflow-hidden rounded-xl bg-black shadow-2xl shadow-black/60 ring-1 ring-white/[0.06]" style={{ aspectRatio: `${size.width} / ${size.height}`, maxWidth: "100%" }}>
            <Player
              ref={playerRef}
              component={KinoraComposition}
              inputProps={inputProps}
              durationInFrames={frames}
              fps={project.fps}
              compositionWidth={size.width}
              compositionHeight={size.height}
              style={{ width: "100%", height: "100%" }}
              controls={false}
              clickToPlay
              spaceKeyToPlayOrPause={false}
              acknowledgeRemotionLicense
            />
          </div>
        </div>
        <EditInspector project={project} selection={selection} onSplit={split} />
      </div>

      {/* Transport */}
      <div className="flex h-12 shrink-0 items-center gap-2 border-y border-white/[0.05] bg-ink-900 px-3">
        <IconButton label="Previous clip (←)" onClick={() => jump(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </IconButton>
        <button onClick={() => playerRef.current?.toggle()} className="grid h-9 w-9 place-items-center rounded-full bg-fog-50 text-ink-950 transition-transform hover:scale-105" aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
        </button>
        <IconButton label="Next clip (→)" onClick={() => jump(1)}>
          <ChevronRight className="h-4 w-4" />
        </IconButton>
        <TimeReadout total={duration} />
        <div className="mx-2 h-5 w-px bg-white/[0.08]" />
        <Button size="xs" variant="ghost" onClick={split} title="Split the clip under the playhead (S)">
          <Scissors className="h-3.5 w-3.5" /> Split
        </Button>
        <Button size="xs" variant="ghost" onClick={addText}>
          <Type className="h-3.5 w-3.5" /> Add text
        </Button>
        <div className="ml-auto flex items-center gap-1 text-[11px] text-fog-600">
          <span className="mr-2 hidden lg:inline">
            <Kbd>Space</Kbd> play · <Kbd>S</Kbd> split · <Kbd>⌫</Kbd> delete
          </span>
          <IconButton label="Zoom out" onClick={() => setPxPerSec((z) => Math.max(20, z - 12))}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton label="Zoom in" onClick={() => setPxPerSec((z) => Math.min(160, z + 12))}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      <Timeline project={project} pxPerSec={pxPerSec} duration={duration} seek={seek} />
    </div>
  );
}

function TimeReadout({ total }: { total: number }) {
  const t = useUI((s) => s.playheadSec);
  return (
    <span className="ml-1 font-mono text-[12px] tabular-nums text-fog-300">
      {fmtTime(t)} <span className="text-fog-600">/ {fmtTime(total)}</span>
    </span>
  );
}

/* ───────────────────────── Timeline ───────────────────────── */

function Timeline({ project, pxPerSec, duration, seek }: { project: Project; pxPerSec: number; duration: number; seek: (s: number) => void }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [trim, setTrim] = useState<{ id: string; dur: number } | null>(null);
  const [ovlDrag, setOvlDrag] = useState<{ id: string; start: number; dur: number } | null>(null);
  const [dragScene, setDragScene] = useState<string | null>(null);
  const selection = useUI((s) => s.selection);
  const width = Math.max(duration, 10) * pxPerSec + 240;

  const durOf = (s: Scene) => (trim?.id === s.id ? trim.dur : s.durationSec);
  const clips = project.scenes.reduce<{ s: Scene; start: number; dur: number }[]>((acc, s) => {
    const prev = acc[acc.length - 1];
    acc.push({ s, start: prev ? prev.start + prev.dur : 0, dur: durOf(s) });
    return acc;
  }, []);
  const lastClip = clips[clips.length - 1];
  const total = lastClip ? lastClip.start + lastClip.dur : 0;

  const xToSec = (clientX: number) => {
    const r = scrollRef.current!.getBoundingClientRect();
    return (clientX - r.left + scrollRef.current!.scrollLeft - LABEL_W) / pxPerSec;
  };

  const startTrim = (e: React.PointerEvent, s: Scene) => {
    e.stopPropagation();
    e.preventDefault();
    const x0 = e.clientX;
    const d0 = s.durationSec;
    let last = d0;
    const move = (ev: PointerEvent) => {
      last = Math.max(1, Math.min(15, Math.round((d0 + (ev.clientX - x0) / pxPerSec) * 2) / 2));
      setTrim({ id: s.id, dur: last });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setTrim(null);
      if (last !== d0) mutate(project.id, (p) => updateScene(p, { sceneId: s.id, durationSec: last }));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const startOverlayDrag = (e: React.PointerEvent, o: TextOverlay, mode: "move" | "resize") => {
    e.stopPropagation();
    e.preventDefault();
    useUI.getState().select({ overlayId: o.id });
    const x0 = e.clientX;
    let cur = { id: o.id, start: o.startSec, dur: o.durationSec };
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) / pxPerSec;
      cur =
        mode === "move"
          ? { ...cur, start: Math.max(0, Math.min(total - 0.5, Math.round((o.startSec + dx) * 4) / 4)) }
          : { ...cur, dur: Math.max(0.5, Math.min(30, Math.round((o.durationSec + dx) * 4) / 4)) };
      setOvlDrag(cur);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setOvlDrag(null);
      if (cur.start !== o.startSec || cur.dur !== o.durationSec) mutate(project.id, (p) => updateOverlay(p, o.id, { startSec: cur.start, durationSec: cur.dur }));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const scrub = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    seek(xToSec(e.clientX));
    const move = (ev: PointerEvent) => seek(xToSec(ev.clientX));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const ticks = [];
  const step = pxPerSec >= 80 ? 0.5 : pxPerSec >= 40 ? 1 : 2;
  for (let t = 0; t <= Math.max(duration, 10) + 2; t += step) ticks.push(t);

  return (
    <div ref={scrollRef} className="relative h-[232px] shrink-0 overflow-x-auto overflow-y-hidden bg-ink-950 scroll-thin" aria-label="Timeline">
      <div className="relative" style={{ width: width + LABEL_W }}>
        {/* Ruler */}
        <div className="sticky top-0 z-20 flex h-7 border-b border-white/[0.05] bg-ink-900">
          <div className="sticky left-0 z-10 shrink-0 bg-ink-900" style={{ width: LABEL_W }} />
          <div className="relative flex-1 cursor-pointer" onPointerDown={scrub}>
            {ticks.map((t) => (
              <div key={t} className="absolute top-0 h-full" style={{ left: t * pxPerSec }}>
                <div className={cn("w-px bg-white/15", Number.isInteger(t) ? "h-2.5" : "h-1.5")} />
                {Number.isInteger(t) && (step < 2 || t % 2 === 0) && <span className="absolute left-1 top-2.5 font-mono text-[9.5px] text-fog-600">{t}s</span>}
              </div>
            ))}
          </div>
        </div>

        <Track label="Video" icon={<Video className="h-3.5 w-3.5" />} onScrub={scrub} height={64}>
          {clips.map(({ s, start, dur }, i) => {
            const sel = selection.sceneId === s.id;
            return (
              <div
                key={s.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", s.id);
                  setDragScene(s.id);
                }}
                onDragEnd={() => setDragScene(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain");
                  if (id && id !== s.id) mutate(project.id, (p) => moveScene(p, id, i));
                  setDragScene(null);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  useUI.getState().select({ sceneId: s.id });
                  seek(start + 0.01);
                }}
                className={cn(
                  "group absolute top-1.5 bottom-1.5 cursor-pointer overflow-hidden rounded-lg border bg-ink-800 transition-[border-color,opacity]",
                  sel ? "z-10 border-ember" : "border-white/[0.1] hover:border-white/25",
                  dragScene === s.id && "opacity-40",
                )}
                style={{ left: start * pxPerSec + 1, width: dur * pxPerSec - 2 }}
                title={`${s.title} · ${dur}s`}
              >
                {s.keyframe ? (
                  <div className="absolute inset-0 flex">
                    {Array.from({ length: Math.max(1, Math.ceil((dur * pxPerSec) / 60)) }).map((_, k) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={k} src={s.keyframe!.url} alt="" className="h-full w-[60px] shrink-0 object-cover opacity-80" draggable={false} />
                    ))}
                  </div>
                ) : (
                  <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${project.bible.style.palette[0]}, ${project.bible.style.palette[1]})` }} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                <div className="absolute left-1.5 top-1 flex items-center gap-1 text-[10.5px] font-medium text-white">
                  <span className="font-mono text-white/60">{i + 1}</span>
                  <span className="truncate">{s.title}</span>
                </div>
                <div className="absolute bottom-1 left-1.5 flex items-center gap-1 font-mono text-[9.5px] text-white/70">
                  {dur}s{s.clip ? <span className="rounded bg-mint/80 px-1 text-[8.5px] font-bold text-ink-950">VID</span> : !s.keyframe ? <span className="text-white/50">draft</span> : null}
                </div>
                {i > 0 && s.transition !== "cut" && <div className="absolute -left-px top-1/2 h-4 w-2 -translate-y-1/2 rounded-r bg-violet/80" title={`${s.transition} transition`} />}
                <div onPointerDown={(e) => startTrim(e, s)} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/0 transition-colors hover:bg-ember/70 group-hover:bg-white/20" title="Drag to trim" />
              </div>
            );
          })}
        </Track>

        <Track label="Text" icon={<Type className="h-3.5 w-3.5" />} onScrub={scrub} height={30}>
          {project.overlays.map((o) => {
            const d = ovlDrag?.id === o.id ? ovlDrag : { start: o.startSec, dur: o.durationSec };
            const sel = selection.overlayId === o.id;
            return (
              <div
                key={o.id}
                onPointerDown={(e) => startOverlayDrag(e, o, "move")}
                className={cn("absolute top-1 bottom-1 cursor-grab overflow-hidden rounded-md border px-1.5 text-[10.5px] leading-[20px] active:cursor-grabbing", sel ? "z-10 border-ember bg-ember/25 text-fog-50" : "border-amber/30 bg-amber/15 text-amber")}
                style={{ left: d.start * pxPerSec, width: Math.max(16, d.dur * pxPerSec) }}
                title={o.text}
              >
                <span className="truncate">{o.text}</span>
                <div onPointerDown={(e) => startOverlayDrag(e, o, "resize")} className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize hover:bg-ember/70" />
              </div>
            );
          })}
        </Track>

        <Track label="Voice" icon={<Mic className="h-3.5 w-3.5" />} onScrub={scrub} height={26} muted={!project.audio.voiceover}>
          {project.audio.voiceover &&
            clips.map(({ s, start, dur }) =>
              s.narration.trim() ? (
                <div key={s.id} className={cn("absolute top-1 bottom-1 overflow-hidden rounded-md px-1.5 text-[10px] leading-[18px]", s.voice ? "bg-mint/20 text-mint" : "border border-dashed border-mint/25 text-mint/50")} style={{ left: start * pxPerSec + 1, width: dur * pxPerSec - 2 }} title={s.narration}>
                  <Waveform seed={s.id} on={!!s.voice} />
                  <span className="relative truncate">{s.narration}</span>
                </div>
              ) : null,
            )}
        </Track>

        <Track label="Music" icon={<Music className="h-3.5 w-3.5" />} onScrub={scrub} height={26} muted={!project.audio.music}>
          {project.audio.music && (
            <div className={cn("absolute left-0 top-1 bottom-1 overflow-hidden rounded-md px-1.5 text-[10px] leading-[18px]", project.audio.music.asset ? "bg-violet/25 text-violet" : "border border-dashed border-violet/30 text-violet/60")} style={{ width: total * pxPerSec - 2 }}>
              <Waveform seed="music" on={!!project.audio.music.asset} />
              <span className="relative">
                {project.audio.music.mood}
                {project.audio.music.asset ? "" : " · not generated yet"}
              </span>
            </div>
          )}
        </Track>

        <Track label="Captions" icon={<Captions className="h-3.5 w-3.5" />} onScrub={scrub} height={22} muted={!project.audio.captions}>
          {project.audio.captions && <div className="absolute left-0 top-1 bottom-1 rounded-md bg-white/[0.07] px-1.5 text-[10px] leading-[14px] text-fog-400" style={{ width: total * pxPerSec - 2 }}>{project.audio.captions.replace("-", " ")} · auto-timed from voiceover</div>}
        </Track>

        <Playhead pxPerSec={pxPerSec} />
      </div>
    </div>
  );
}

function Playhead({ pxPerSec }: { pxPerSec: number }) {
  const t = useUI((s) => s.playheadSec);
  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-30" style={{ left: LABEL_W + t * pxPerSec }}>
      <div className="absolute -left-[5px] top-0 h-3 w-[11px] rounded-b-sm bg-ember" />
      <div className="absolute left-0 top-0 h-full w-px bg-ember" />
    </div>
  );
}

function Track({ label, icon, children, onScrub, height, muted }: { label: string; icon: React.ReactNode; children: React.ReactNode; onScrub: (e: React.PointerEvent) => void; height: number; muted?: boolean }) {
  return (
    <div className="flex border-b border-white/[0.04]" style={{ height }}>
      <div className={cn("sticky left-0 z-20 flex shrink-0 items-center gap-1.5 border-r border-white/[0.05] bg-ink-900 px-2.5 text-[11px] font-medium", muted ? "text-fog-600" : "text-fog-400")} style={{ width: LABEL_W }}>
        {icon}
        {label}
      </div>
      <div className="timeline-grid relative flex-1" onPointerDown={onScrub}>
        {children}
      </div>
    </div>
  );
}

function Waveform({ seed, on }: { seed: string; on: boolean }) {
  const bars = useMemo(() => {
    let h = 0;
    for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const out: number[] = [];
    for (let i = 0; i < 80; i++) {
      h = (h * 1103515245 + 12345) >>> 0;
      out.push(0.25 + ((h % 1000) / 1000) * 0.75 * (0.6 + 0.4 * Math.sin(i / 3)));
    }
    return out;
  }, [seed]);
  if (!on) return null;
  return (
    <div className="absolute inset-0 flex items-center gap-[2px] px-1 opacity-40">
      {bars.map((b, i) => (
        <span key={i} className="w-[2px] shrink-0 rounded-full bg-current" style={{ height: `${b * 100}%` }} />
      ))}
    </div>
  );
}

/* ───────────────────────── Inspector ───────────────────────── */

function EditInspector({ project, selection, onSplit }: { project: Project; selection: { sceneId?: string; overlayId?: string }; onSplit: () => void }) {
  const scene = project.scenes.find((s) => s.id === selection.sceneId);
  const overlay = project.overlays.find((o) => o.id === selection.overlayId);
  return (
    <aside className="h-full w-[290px] shrink-0 overflow-y-auto border-l border-white/[0.05] bg-ink-900/50 p-4 scroll-thin" aria-label="Clip inspector">
      {overlay ? <OverlayInspector key={overlay.id} project={project} o={overlay} /> : scene ? <SceneInspector key={scene.id} project={project} s={scene} onSplit={onSplit} /> : <ProjectAudioInspector project={project} />}
    </aside>
  );
}

function SceneInspector({ project, s, onSplit }: { project: Project; s: Scene; onSplit: () => void }) {
  const narration = useCommit(s.narration, (v) => mutate(project.id, (p) => updateScene(p, { sceneId: s.id, narration: v.slice(0, 400) })), { allowEmpty: true, multiline: true });
  const idx = project.scenes.findIndex((x) => x.id === s.id);
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Clip {idx + 1}</div>
      <div className="mt-1 text-[15px] font-semibold text-fog-50">{s.title}</div>
      {s.keyframe && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.keyframe.url} alt="" className="mt-3 aspect-video w-full rounded-lg object-cover" />
      )}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[11px] text-fog-500">Length</span>
          <Select value={String(s.durationSec)} options={Array.from({ length: 29 }, (_, i) => String(1 + i * 0.5)).map((v) => ({ value: v, label: `${v}s` }))} onChange={(v) => mutate(project.id, (p) => updateScene(p, { sceneId: s.id, durationSec: Number(v) }))} className="mt-0.5" />
        </label>
        <label className="block">
          <span className="text-[11px] text-fog-500">Transition in</span>
          <Select value={s.transition} options={TRANSITIONS} onChange={(v) => mutate(project.id, (p) => updateScene(p, { sceneId: s.id, transition: v }))} className="mt-0.5" />
        </label>
        <label className="col-span-2 block">
          <span className="text-[11px] text-fog-500">Camera move</span>
          <Select value={s.camera} options={CAMERAS} onChange={(v) => mutate(project.id, (p) => updateScene(p, { sceneId: s.id, camera: v }))} className="mt-0.5" />
        </label>
      </div>
      <label className="mt-3 block">
        <span className="text-[11px] text-fog-500">Voiceover / dialogue</span>
        <textarea {...narration} rows={3} className={cn(inputCls, "mt-0.5 resize-none text-[13px] [field-sizing:content]")} />
      </label>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button size="sm" onClick={onSplit}>
          <Scissors className="h-3.5 w-3.5" /> Split
        </Button>
        <Button size="sm" onClick={() => mutate(project.id, (p) => duplicateScene(p, s.id))}>
          <Copy className="h-3.5 w-3.5" /> Duplicate
        </Button>
        <Button size="sm" onClick={() => void generate(project.id, ["image"], { sceneIds: [s.id], source: "user" })}>
          <Sparkles className="h-3.5 w-3.5" /> {s.keyframe ? "Redo frame" : "Keyframe"}
        </Button>
        <Button size="sm" onClick={() => void generate(project.id, ["video"], { sceneIds: [s.id], source: "user" })} disabled={!!s.clip}>
          <Clapperboard className="h-3.5 w-3.5" /> Animate
        </Button>
        <Button
          size="sm"
          variant="danger"
          className="col-span-2"
          onClick={() => {
            mutate(project.id, (p) => deleteScene(p, { sceneId: s.id }));
            useUI.getState().select({});
          }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete clip
        </Button>
      </div>
    </div>
  );
}

function OverlayInspector({ project, o }: { project: Project; o: TextOverlay }) {
  const text = useCommit(o.text, (v) => mutate(project.id, (p) => updateOverlay(p, o.id, { text: v.slice(0, 80) })));
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Text overlay</div>
      <input {...text} className={cn(inputCls, "mt-2 text-[14px]")} aria-label="Overlay text" />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[11px] text-fog-500">Style</span>
          <Select value={o.style} options={[{ value: "headline", label: "Headline" }, { value: "label", label: "Label" }, { value: "cta", label: "Call to action" }]} onChange={(v) => mutate(project.id, (p) => updateOverlay(p, o.id, { style: v }))} className="mt-0.5" />
        </label>
        <label className="block">
          <span className="text-[11px] text-fog-500">Position</span>
          <Select value={o.position} options={[{ value: "top", label: "Top" }, { value: "center", label: "Center" }, { value: "bottom", label: "Bottom" }]} onChange={(v) => mutate(project.id, (p) => updateOverlay(p, o.id, { position: v }))} className="mt-0.5" />
        </label>
      </div>
      <div className="mt-3 text-[12px] text-fog-500">
        Starts at {o.startSec}s for {o.durationSec}s. Drag it on the timeline to move, or drag its edge to resize.
      </div>
      <Button
        size="sm"
        variant="danger"
        className="mt-4 w-full"
        onClick={() => {
          mutate(project.id, (p) => deleteOverlay(p, o.id));
          useUI.getState().select({});
        }}
      >
        <Trash2 className="h-3.5 w-3.5" /> Delete text
      </Button>
    </div>
  );
}

function ProjectAudioInspector({ project }: { project: Project }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">Sound & captions</div>
      <div className="mt-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-fog-100">Voiceover</span>
          <Toggle checked={project.audio.voiceover} onChange={(v) => mutate(project.id, (p) => setProject(p, { voiceover: v }))} label="Voiceover" />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-fog-100">Music</span>
          <Toggle checked={!!project.audio.music} onChange={(v) => mutate(project.id, (p) => setMusic(p, { enabled: v }))} label="Music" />
        </div>
        {project.audio.music && (
          <label className="block">
            <span className="text-[11px] text-fog-500">Music volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              defaultValue={project.audio.music.volume}
              onPointerUp={(e) => {
                const v = Number((e.target as HTMLInputElement).value);
                mutate(project.id, (p) => (p.audio.music ? { ...p, audio: { ...p.audio, music: { ...p.audio.music, volume: v } } } : p));
              }}
              className="mt-1 w-full accent-[#8b7cff]"
            />
          </label>
        )}
        <label className="block">
          <span className="text-[11px] text-fog-500">Captions</span>
          <Select<CaptionStyle | "off">
            value={project.audio.captions ?? "off"}
            options={[{ value: "off", label: "Off" }, ...CAPTION_STYLES.map((c) => ({ value: c, label: c.replace("-", " ") }))]}
            onChange={(v) => mutate(project.id, (p) => setCaptions(p, { style: v }))}
            className="mt-0.5"
          />
        </label>
      </div>
      <div className="mt-6 rounded-xl border border-white/[0.06] bg-ink-850 p-3 text-[12px] leading-relaxed text-fog-400">
        <div className="mb-1 flex items-center gap-1.5 font-medium text-fog-200">
          <Plus className="h-3.5 w-3.5" /> Tips
        </div>
        Click a clip to edit it. Drag clips to reorder and drag their right edge to trim. Click the ruler to jump. Ask the Director for bigger changes, like “make the ending punchier”.
      </div>
    </div>
  );
}
