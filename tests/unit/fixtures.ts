import { createProject } from "@/lib/project";
import { createStoryboard } from "@/lib/commands";
import type { Project } from "@/lib/types";

/** A small 3-scene project with one character, used across tests. */
export function sampleProject(overrides: Partial<Project["settings"]> = {}): Project {
  const base = createProject({ format: "short", title: "Test film" });
  const p = createStoryboard(base, {
    title: "Pip finds a key",
    logline: "A small robot finds a mysterious key.",
    cast: [{ name: "Pip", description: "small round robot, teal paint, one antenna" }],
    scenes: [
      { title: "Opening", narration: "PIP: Hello?", visual: "Pip rolls into a dusty attic", characters: ["Pip"], durationSec: 3 },
      { title: "Discovery", narration: "", visual: "A brass key glints under a floorboard", durationSec: 2 },
      { title: "Ending", narration: "What does it open?", visual: "Pip holds the key up to the light", characters: ["Pip"], durationSec: 4 },
    ],
  });
  return { ...p, settings: { ...p.settings, ...overrides } };
}
