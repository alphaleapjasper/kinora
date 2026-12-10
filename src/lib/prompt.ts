import type { Project, Scene } from "./types";
import { getStyle } from "./styles";

/**
 * Deterministic prompt compilation: Story Bible (style + locked cast) + shot
 * vocabulary + negatives. Users and the Director never write model-specific
 * prompts, which is how Kinora enforces consistency across scenes.
 */
export function compileShotPrompt(scene: Scene, project: Project): string {
  const style = getStyle(project.bible.style.preset);
  const cast = project.bible.cast.filter((c) => scene.characterIds.includes(c.id));
  const castText = cast.map((c) => `${c.name}: ${c.description}`).join("; ");
  const parts = [
    `${scene.shot} shot, ${scene.camera} camera`,
    scene.visual,
    castText && `Characters (keep identical across shots): ${castText}`,
    `Style: ${style.prompt}`,
    project.bible.style.notes && `Look notes: ${project.bible.style.notes}`,
    `Aspect ${project.aspect}`,
  ];
  const negatives = ["text artifacts", "extra limbs", "watermark", "logo distortion"];
  if (project.settings.kidsSafe) negatives.push("scary imagery", "violence", "weapons", "gore");
  return `${parts.filter(Boolean).join(". ")}. Avoid: ${negatives.join(", ")}.`;
}
