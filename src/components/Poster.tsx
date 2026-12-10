"use client";

import { useMemo } from "react";
import { generateArt } from "@/lib/art";
import { getStyle } from "@/lib/styles";
import { FORMAT_META } from "@/lib/project";
import type { Template } from "@/lib/templates";
import type { Aspect, Project } from "@/lib/types";
import { cn } from "./ui";

export function templateArt(t: Template, aspect?: Aspect): string {
  const style = getStyle(t.style);
  const hero = t.scenes[0];
  return generateArt({
    seed: t.id,
    text: `${hero?.[2] ?? t.title} ${t.title} ${t.genre}`,
    palette: style.palette,
    aspect: aspect ?? FORMAT_META[t.format].aspect,
    figures: t.cast.slice(0, 2).map((_, i) => ["#ff9e5e", "#8b7cff"][i]),
    dark: t.genre === "Horror" || t.style === "noir" || t.style === "neon" ? true : undefined,
  });
}

export function projectCover(p: Project): string {
  const withArt = p.scenes.find((s) => s.keyframe?.url);
  if (withArt?.keyframe) return withArt.keyframe.url;
  return generateArt({ seed: p.id, text: `${p.scenes[0]?.visual ?? p.title} ${p.title}`, palette: p.bible.style.palette, aspect: p.aspect });
}

export function TemplatePoster({ t, className, aspect }: { t: Template; className?: string; aspect?: Aspect }) {
  const src = useMemo(() => templateArt(t, aspect), [t, aspect]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={cn("h-full w-full object-cover", className)} draggable={false} />;
}
