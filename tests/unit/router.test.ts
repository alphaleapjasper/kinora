import { describe, expect, it } from "vitest";
import { fallbackModel, MODEL_REGISTRY, RETIRED_MODELS, routeModel } from "@/lib/router";
import { estimate, RENDER_COST } from "@/lib/cost";
import { sampleProject } from "./fixtures";

describe("model routing", () => {
  it("has at least two routes from two vendors for every capability (FR-GEN-004, TR-GW-003)", () => {
    for (const kind of ["image", "video", "voice", "music"] as const) {
      const models = MODEL_REGISTRY.filter((m) => m.kind === kind);
      expect(models.length, kind).toBeGreaterThanOrEqual(2);
      expect(new Set(models.map((m) => m.vendor)).size, kind).toBeGreaterThanOrEqual(2);
    }
  });

  it("never routes to a retired model (FR-GEN-028, TR-GW-010)", () => {
    const retired = new Set(RETIRED_MODELS.map((m) => m.id));
    expect(retired.has("sora-2")).toBe(true);
    for (const m of MODEL_REGISTRY) expect(retired.has(m.id)).toBe(false);
  });

  it("routes within the requested tier and falls back to a different model", () => {
    for (const tier of ["draft", "balanced", "cinematic"] as const) {
      const m = routeModel("video", tier);
      expect(m.tiers).toContain(tier);
      const fb = fallbackModel(m);
      expect(fb).toBeDefined();
      expect(fb!.id).not.toBe(m.id);
    }
  });

  it("prices video per second and sums estimate lines", () => {
    const p = sampleProject();
    const e = estimate(p, ["image", "video"]);
    expect(e.total).toBe(e.lines.reduce((a, l) => a + l.credits, 0));
    const draft = estimate(p, ["video"], undefined, "draft").total;
    const cinematic = estimate(p, ["video"], undefined, "cinematic").total;
    expect(cinematic).toBeGreaterThan(draft);
    expect(RENDER_COST["4k"]).toBeGreaterThan(RENDER_COST["1080p"]);
  });
});
