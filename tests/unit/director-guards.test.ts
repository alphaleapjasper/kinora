import { beforeEach, describe, expect, it } from "vitest";
import { checkSpend } from "@/lib/generation";
import { executeTool, KIDS_SAFE_REFUSAL } from "@/lib/agent/executor";
import { undoLastStep, useAgent } from "@/lib/agent/client";
import { TOOL_CLASS, TOOL_SCHEMAS, SPENDING_TOOLS } from "@/lib/agent/tools";
import { historyDepth, useProjects, useWallet, usageFrom } from "@/lib/store";
import { sampleProject } from "./fixtures";

beforeEach(() => {
  useProjects.setState({ projects: {}, order: [] });
  useProjects.temporal.getState().clear();
  useAgent.setState({ threads: {} });
});

describe("spending checks (FR-CRD-006, AC-017)", () => {
  const p = sampleProject({ budgetCredits: 2000 });
  it("allows a spend within balance and cap", () => {
    expect(checkSpend(p, 100, 500, 0)).toEqual({ ok: true });
  });
  it("refuses when credits are short", () => {
    const r = checkSpend(p, 600, 500, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/Not enough credits/);
  });
  it("refuses a 300-credit request with 1,900 of 2,000 used, explaining how to change the cap", () => {
    const r = checkSpend(p, 300, 10_000, 1900);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/budget cap/);
      expect(r.reason).toMatch(/Safety & spending/);
    }
  });
  it("counts captured spend and open holds per project", () => {
    const w = { spentByProject: { a: 120 }, ledger: [{ id: "h", label: "x", amount: -30, kind: "hold" as const, at: 0, projectId: "a" }] };
    expect(usageFrom(w, "a")).toBe(150);
    expect(usageFrom(w, "b")).toBe(0);
  });
  it("never captures more than was held", () => {
    useWallet.setState({ balance: 1000, held: 0, ledger: [], spentByProject: {} });
    const id = useWallet.getState().hold(50, "test", "proj");
    useWallet.getState().capture(id, 80);
    expect(useWallet.getState().balance).toBe(950);
    expect(useWallet.getState().spentByProject.proj).toBe(50);
  });
});

describe("Director action classes (FR-AGT-033, FR-AGT-036)", () => {
  it("classifies every tool, and only generate, run and export spend", () => {
    expect(Object.keys(TOOL_CLASS).sort()).toEqual(Object.keys(TOOL_SCHEMAS).sort());
    expect([...SPENDING_TOOLS].sort()).toEqual(["export_video", "generate_assets", "run_workflow"]);
  });
  it("has no tool that buys credits, changes plans, raises caps or deletes projects", () => {
    for (const name of Object.keys(TOOL_SCHEMAS)) expect(name).not.toMatch(/^(buy|purchase|top_up|change_plan|set_plan|raise|set_budget|delete_project|publish)/);
    const fields = JSON.stringify(Object.values(TOOL_SCHEMAS).map((s) => Object.keys(s.shape)));
    expect(fields).not.toMatch(/budgetCredits|autoApproveBelow|balance/);
  });
  it("refuses to turn kids-safe off but applies the rest (FR-KID-007, AC-012, TR-CMD-013)", async () => {
    const p = sampleProject({ kidsSafe: true });
    useProjects.getState().upsert(p);
    const r = await executeTool("set_project", { kidsSafe: false, title: "Renamed" }, p.id);
    expect(r.ok).toBe(false);
    expect(r.content).toContain(KIDS_SAFE_REFUSAL);
    const after = useProjects.getState().projects[p.id];
    expect(after.settings.kidsSafe).toBe(true);
    expect(after.title).toBe("Renamed");
  });
  it("can still turn kids-safe on", async () => {
    const p = sampleProject({ kidsSafe: false });
    useProjects.getState().upsert(p);
    const r = await executeTool("set_project", { kidsSafe: true }, p.id);
    expect(r.ok).toBe(true);
    expect(useProjects.getState().projects[p.id].settings.kidsSafe).toBe(true);
  });
});

describe("undo the Director's last step (FR-AGT-014, FR-AGT-015)", () => {
  it("reverts every change in the step together", async () => {
    const p = sampleProject();
    useProjects.getState().upsert(p);
    useProjects.temporal.getState().clear();
    await executeTool("update_scene", { sceneId: p.scenes[0].id, narration: "PIP: changed" }, p.id);
    await executeTool("set_project", { aspect: "16:9" }, p.id);
    const depth = historyDepth();
    expect(depth).toBe(2);
    useAgent.getState().setThread(p.id, () => ({
      messages: [],
      items: [
        { id: "a1", kind: "action", label: "Edited", ok: true, stepId: "s1" },
        { id: "a2", kind: "action", label: "Aspect", ok: true, stepId: "s1", undo: { depthAfter: depth, steps: 2, changes: 2 } },
      ],
    }));
    const r = undoLastStep(p.id);
    expect(r.ok).toBe(true);
    const after = useProjects.getState().projects[p.id];
    expect(after.scenes[0].narration).toBe("PIP: Hello?");
    expect(after.aspect).toBe(p.aspect);
    expect(useAgent.getState().threads[p.id].items.every((i) => i.kind !== "action" || i.undone)).toBe(true);
  });
  it("refuses when newer edits were made after the step", async () => {
    const p = sampleProject();
    useProjects.getState().upsert(p);
    useProjects.temporal.getState().clear();
    await executeTool("set_project", { aspect: "1:1" }, p.id);
    useAgent.getState().setThread(p.id, () => ({ messages: [], items: [{ id: "a1", kind: "action", label: "Aspect", ok: true, stepId: "s1", undo: { depthAfter: 1, steps: 1, changes: 1 } }] }));
    await executeTool("set_project", { title: "Newer" }, p.id);
    expect(undoLastStep(p.id).ok).toBe(false);
  });
  it("says so when there is nothing to undo", () => {
    expect(undoLastStep("nothing").ok).toBe(false);
  });
});

describe("navigation after the landing-page move", () => {
  it("sends the Director's 'home' to the studio home at /app, not the landing page", async () => {
    const { registerNavigator } = await import("@/lib/nav");
    const visited: string[] = [];
    registerNavigator((p) => visited.push(p));
    await executeTool("navigate", { screen: "home" }, null);
    expect(visited).toEqual(["/app"]);
  });
});
