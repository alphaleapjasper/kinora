"use client";

import { AbsoluteFill, Html5Audio, Html5Video, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import type { Aspect, Camera, CaptionStyle, Project, Scene, TextOverlay } from "@/lib/types";

/**
 * The film as a Remotion composition. The same component previews in the browser
 * (<Player>) and renders server-side to MP4 (see docs/TECHNICAL_DESIGN.md §8).
 */

export const OVERLAP_FRAMES = 10;

export function compositionSize(aspect: Aspect) {
  if (aspect === "9:16") return { width: 1080, height: 1920 };
  if (aspect === "1:1") return { width: 1080, height: 1080 };
  return { width: 1920, height: 1080 };
}

export function framesFor(p: Project) {
  return Math.max(1, Math.round(p.scenes.reduce((a, s) => a + s.durationSec, 0) * p.fps));
}

export type CompositionProps = { project: Project };

export function KinoraComposition({ project }: CompositionProps) {
  const { fps } = useVideoConfig();
  const starts = project.scenes.reduce<number[]>((acc, s, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + project.scenes[i - 1].durationSec);
    return acc;
  }, []);
  const music = project.audio.music;
  return (
    <AbsoluteFill style={{ background: "#050507", fontFamily: "var(--font-geist-sans), system-ui, sans-serif" }}>
      {project.scenes.map((s, i) => {
        const from = Math.round(starts[i] * fps);
        const len = Math.max(1, Math.round(s.durationSec * fps));
        const isLast = i === project.scenes.length - 1;
        return (
          <Sequence key={s.id} from={from} durationInFrames={len + (isLast ? 0 : OVERLAP_FRAMES)} name={`${i + 1}. ${s.title}`}>
            <SceneLayer scene={s} index={i} project={project} len={len} />
          </Sequence>
        );
      })}
      {project.scenes.map((s, i) => {
        if (!s.voice?.url || s.voice.demo) return null;
        const start = project.scenes.slice(0, i).reduce((a, x) => a + x.durationSec, 0);
        return (
          <Sequence key={`vo-${s.id}`} from={Math.round(start * fps)} durationInFrames={Math.round(s.durationSec * fps)}>
            <Html5Audio src={s.voice.url} />
          </Sequence>
        );
      })}
      {music?.asset?.url && !music.asset.demo && <Html5Audio src={music.asset.url} volume={music.volume} loop />}
      {project.overlays.map((o) => (
        <Sequence key={o.id} from={Math.round(o.startSec * fps)} durationInFrames={Math.max(1, Math.round(o.durationSec * fps))}>
          <OverlayLayer overlay={o} />
        </Sequence>
      ))}
      <AiLabel />
    </AbsoluteFill>
  );
}

function cameraTransform(camera: Camera, t: number, frame: number): string {
  const e = Easing.inOut(Easing.ease)(t);
  switch (camera) {
    case "push-in":
      return `scale(${1.02 + e * 0.14})`;
    case "pull-out":
      return `scale(${1.16 - e * 0.14})`;
    case "pan":
      return `scale(1.14) translateX(${-5 + e * 10}%)`;
    case "tilt":
      return `scale(1.14) translateY(${5 - e * 10}%)`;
    case "orbit":
      return `scale(${1.12 + e * 0.04}) rotate(${-1.5 + e * 3}deg) translateX(${-3 + e * 6}%)`;
    case "handheld": {
      const x = Math.sin(frame / 9) * 0.6 + Math.sin(frame / 3.7) * 0.25;
      const y = Math.cos(frame / 11) * 0.5 + Math.sin(frame / 4.3) * 0.2;
      return `scale(1.08) translate(${x}%, ${y}%) rotate(${Math.sin(frame / 13) * 0.4}deg)`;
    }
    case "tracking":
      return `scale(1.18) translateX(${7 - e * 14}%)`;
    default:
      return `scale(${1.02 + e * 0.03})`;
  }
}

function SceneLayer({ scene, index, project, len }: { scene: Scene; index: number; project: Project; len: number }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const t = Math.min(1, frame / len);
  const tr = index === 0 ? "cut" : scene.transition;
  const inT = interpolate(frame, [0, OVERLAP_FRAMES], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  let enter: React.CSSProperties = {};
  if (tr === "fade") enter = { opacity: inT };
  if (tr === "slide") enter = { transform: `translateX(${(1 - Easing.out(Easing.cubic)(inT)) * 100}%)` };
  if (tr === "zoom") enter = { opacity: inT, transform: `scale(${1.25 - inT * 0.25})` };

  const realClip = scene.clip && !scene.clip.demo && /\.(mp4|webm|mov)(\?|$)/i.test(scene.clip.url) ? scene.clip : null;
  const still = scene.clip?.url && !realClip ? scene.clip.url : scene.keyframe?.url;
  const animated = Boolean(scene.clip);

  return (
    <AbsoluteFill style={{ overflow: "hidden", ...enter }}>
      {realClip ? (
        <Html5Video src={realClip.url} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
      ) : still ? (
        <AbsoluteFill style={{ transform: cameraTransform(animated ? scene.camera : "static", t, frame), transformOrigin: "50% 50%" }}>
          <Img src={still} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      ) : (
        <DraftCard scene={scene} index={index} project={project} unit={unit} />
      )}
      {animated && !realClip && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.35))" }} />}
      {project.audio.captions && scene.narration.trim() && <Captions text={stripSpeaker(scene.narration)} style={project.audio.captions} len={len} unit={unit} />}
    </AbsoluteFill>
  );
}

function stripSpeaker(text: string) {
  return text.replace(/^[A-Z][\w' -]{0,24}:\s*/, "");
}

function DraftCard({ scene, index, project, unit }: { scene: Scene; index: number; project: Project; unit: number }) {
  const pal = project.bible.style.palette;
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${pal[0] ?? "#111"} 0%, ${pal[1] ?? "#223"} 60%, ${pal[2] ?? "#444"} 140%)`, padding: 80 * unit, justifyContent: "center" }}>
      <div style={{ position: "absolute", inset: 0, background: `repeating-linear-gradient(115deg, rgba(255,255,255,0.025) 0 ${18 * unit}px, transparent ${18 * unit}px ${36 * unit}px)`, transform: `translateX(${(frame % 60) * 0.6 * unit}px)` }} />
      <div style={{ position: "relative", color: "rgba(255,255,255,0.55)", fontSize: 30 * unit, letterSpacing: 4 * unit, textTransform: "uppercase", fontFamily: "var(--font-geist-mono), monospace" }}>
        Scene {String(index + 1).padStart(2, "0")} · {scene.shot} · {scene.camera}
      </div>
      <div style={{ position: "relative", marginTop: 18 * unit, color: "#fff", fontSize: 92 * unit, lineHeight: 1.02, fontFamily: "'Instrument Serif', serif" }}>{scene.title}</div>
      <div style={{ position: "relative", marginTop: 26 * unit, color: "rgba(255,255,255,0.72)", fontSize: 36 * unit, lineHeight: 1.35, maxWidth: 900 * unit }}>{scene.visual}</div>
      <div style={{ position: "relative", marginTop: 40 * unit, display: "inline-flex", alignSelf: "flex-start", padding: `${10 * unit}px ${20 * unit}px`, borderRadius: 999, border: "1px solid rgba(255,255,255,0.25)", color: "rgba(255,255,255,0.7)", fontSize: 26 * unit }}>
        {scene.status === "generating" || scene.status === "queued" ? "Generating…" : "Draft · preview keyframes to see this shot"}
      </div>
    </AbsoluteFill>
  );
}

function Captions({ text, style, len, unit }: { text: string; style: CaptionStyle; len: number; unit: number }) {
  const frame = useCurrentFrame();
  const words = text.split(/\s+/).filter(Boolean);
  const per = len / Math.max(1, words.length);
  const idx = Math.min(words.length - 1, Math.floor(frame / per));

  if (style === "subtitle" || style === "minimal") {
    const chunk = 9;
    const start = Math.floor(idx / chunk) * chunk;
    const line = words.slice(start, start + chunk).join(" ");
    return (
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: (style === "minimal" ? 90 : 120) * unit }}>
        <div
          style={{
            maxWidth: "86%",
            textAlign: "center",
            color: "#fff",
            fontSize: (style === "minimal" ? 34 : 42) * unit,
            fontWeight: style === "minimal" ? 400 : 500,
            lineHeight: 1.3,
            padding: style === "subtitle" ? `${10 * unit}px ${22 * unit}px` : 0,
            borderRadius: 12 * unit,
            background: style === "subtitle" ? "rgba(0,0,0,0.62)" : "transparent",
            textShadow: style === "minimal" ? "0 2px 12px rgba(0,0,0,0.8)" : "none",
            textTransform: style === "minimal" ? "lowercase" : "none",
          }}
        >
          {line}
        </div>
      </AbsoluteFill>
    );
  }

  // bold-pop and karaoke show short groups of words, centered low-third
  const group = 3;
  const start = Math.floor(idx / group) * group;
  const shown = words.slice(start, start + group);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: "62%" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `0 ${18 * unit}px`, maxWidth: "88%" }}>
        {shown.map((w, i) => {
          const wi = start + i;
          const active = wi === idx;
          const appeared = wi <= idx;
          const pop = style === "bold-pop" ? spring({ frame: frame - wi * per, fps: 30, config: { damping: 12, stiffness: 220 } }) : 1;
          return (
            <span
              key={wi}
              style={{
                fontSize: 78 * unit,
                fontWeight: 900,
                lineHeight: 1.05,
                letterSpacing: -1 * unit,
                textTransform: "uppercase",
                color: style === "karaoke" ? (active ? "#ffd166" : appeared ? "#fff" : "rgba(255,255,255,0.45)") : active ? "#ffd166" : "#fff",
                opacity: style === "bold-pop" ? (appeared ? 1 : 0) : 1,
                transform: `scale(${style === "bold-pop" ? 0.6 + pop * 0.4 : 1})`,
                WebkitTextStroke: `${6 * unit}px #000`,
                paintOrder: "stroke fill",
                textShadow: `0 ${6 * unit}px ${24 * unit}px rgba(0,0,0,0.5)`,
                display: "inline-block",
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

function OverlayLayer({ overlay }: { overlay: TextOverlay }) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  void durationInFrames;
  const unit = Math.min(width, height) / 1080;
  const s = spring({ frame, fps, config: { damping: 14 } });
  const justify = overlay.position === "top" ? "flex-start" : overlay.position === "bottom" ? "flex-end" : "center";
  const base: React.CSSProperties = { transform: `translateY(${(1 - s) * 40 * unit}px)`, opacity: s, textAlign: "center", maxWidth: "86%" };
  return (
    <AbsoluteFill style={{ justifyContent: justify, alignItems: "center", padding: `${150 * unit}px ${60 * unit}px` }}>
      {overlay.style === "cta" ? (
        <div style={{ ...base, background: "linear-gradient(90deg,#8b7cff,#ec6bc9,#ff9e5e)", color: "#fff", fontWeight: 800, fontSize: 56 * unit, padding: `${22 * unit}px ${46 * unit}px`, borderRadius: 999, boxShadow: "0 20px 60px rgba(0,0,0,0.45)" }}>{overlay.text}</div>
      ) : overlay.style === "label" ? (
        <div style={{ ...base, background: "rgba(0,0,0,0.6)", color: "#fff", fontWeight: 600, fontSize: 40 * unit, padding: `${12 * unit}px ${26 * unit}px`, borderRadius: 14 * unit, letterSpacing: 1 * unit }}>{overlay.text}</div>
      ) : (
        <div style={{ ...base, color: "#fff", fontSize: 120 * unit, lineHeight: 0.98, fontFamily: "'Instrument Serif', serif", textShadow: `0 ${8 * unit}px ${40 * unit}px rgba(0,0,0,0.6)` }}>{overlay.text}</div>
      )}
    </AbsoluteFill>
  );
}

function AiLabel() {
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "flex-end", padding: 36 * unit, pointerEvents: "none" }}>
      <div style={{ fontSize: 22 * unit, color: "rgba(255,255,255,0.75)", background: "rgba(0,0,0,0.35)", padding: `${6 * unit}px ${14 * unit}px`, borderRadius: 999, letterSpacing: 0.5 * unit }}>AI-generated</div>
    </AbsoluteFill>
  );
}
