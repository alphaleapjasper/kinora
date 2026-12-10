"use client";

import { generateArt } from "./art";
import { getTemplate, projectFromTemplate } from "./templates";
import { useProjects } from "./store";
import { uid } from "./project";

/** First-run sample project so the studio isn't empty. Demo keyframes are free and clearly marked. */
export function seedIfEmpty() {
  const s = useProjects.getState();
  if (s.order.length > 0 || localStorage.getItem("kinora-seeded")) return;
  localStorage.setItem("kinora-seeded", "1");
  const t = getTemplate("lighthouse");
  if (!t) return;
  const p = projectFromTemplate(t);
  const withArt = {
    ...p,
    title: "The Last Lighthouse Keeper",
    scenes: p.scenes.map((sc) => ({
      ...sc,
      status: "ready" as const,
      keyframe: {
        id: uid("ast"),
        kind: "image" as const,
        url: generateArt({ seed: sc.id + p.bible.style.preset, text: `${sc.visual} ${sc.title}`, palette: p.bible.style.palette, aspect: p.aspect, figures: p.bible.cast.filter((c) => sc.characterIds.includes(c.id)).map((c) => c.color) }),
        model: "Sample",
        cost: 0,
        createdAt: Date.now(),
        demo: true,
      },
    })),
    createdAt: Date.now() - 1000 * 60 * 60 * 26,
    updatedAt: Date.now() - 1000 * 60 * 60 * 2,
  };
  s.upsert(withArt);
  useProjects.temporal.getState().clear();
}
