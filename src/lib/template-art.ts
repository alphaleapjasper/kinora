/** Deterministic poster art for a template (server- and browser-safe). */
import { generateArt } from "./art";
import { getStyle } from "./styles";
import { FORMAT_META } from "./project";
import type { Template } from "./templates";
import type { Aspect } from "./types";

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
