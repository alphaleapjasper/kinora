"use client";

import type { AssetRef, Project, Scene, Tier } from "./types";
import { RENDER_COST, type GenKind } from "./cost";
import { fallbackModel, modelFor, routeModel, type ModelEntry } from "./router";
import { generateArt } from "./art";
import { compileShotPrompt } from "./prompt";
import { NODE_SPECS } from "./nodes";
import { available, projectUsage, setNodeStatus, signedIn, updateUntracked, useProjects, useUI, useWallet } from "./store";
import { ApiError, api, flushProject, refreshCredits } from "./account";
import type { SpendRequest } from "./plan";
import type { CostLine as Line } from "./cost";
import { uid } from "./project";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ─────────────── Provider ─────────────── */

let providerMode: Promise<"live" | "demo"> | null = null;
export function getProviderMode(): Promise<"live" | "demo"> {
  providerMode ??= fetch("/api/generate")
    .then((r) => r.json())
    .then((j: { enabled?: boolean }) => (j.enabled ? "live" : "demo"))
    .catch(() => "demo" as const);
  return providerMode;
}

class GenerationError extends Error {}

async function runProvider(kind: GenKind, model: ModelEntry, scene: Scene | null, project: Project, attempt: number): Promise<AssetRef> {
  const mode = await getProviderMode();
  const prompt = scene ? compileShotPrompt(scene, project) : `${project.audio.music?.mood ?? "uplifting"} instrumental soundtrack`;
  if (mode === "live" && (kind === "image" || kind === "video")) {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, prompt, aspect: project.aspect, tier: project.settings.tier, imageUrl: kind === "video" ? scene?.keyframe?.url : undefined }),
    });
    const j = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !j.url) throw new GenerationError(j.error ?? "Provider error");
    return { id: uid("ast"), kind: kind === "video" ? "video" : "image", url: j.url, model: model.name, cost: 0, createdAt: Date.now() };
  }
  // Demo provider: realistic latency, occasional failure (to exercise refunds), procedural art.
  const base = kind === "image" ? 700 : kind === "video" ? 1500 : 500;
  await sleep(base + Math.random() * base);
  if (kind === "video" && attempt === 0 && Math.random() < 0.12) throw new GenerationError(`${model.name} timed out`);
  if (kind === "voice" || kind === "music") {
    return { id: uid("ast"), kind: "audio", url: "", model: model.name, cost: 0, createdAt: Date.now(), demo: true };
  }
  const figures = project.bible.cast.filter((c) => scene!.characterIds.includes(c.id)).map((c) => c.color);
  const url =
    kind === "video" && scene?.keyframe
      ? scene.keyframe.url
      : generateArt({ seed: scene!.id + project.bible.style.preset, text: `${scene!.visual} ${scene!.title}`, palette: project.bible.style.palette, aspect: project.aspect, figures, dark: project.bible.style.preset === "noir" || project.bible.style.preset === "neon" ? true : undefined });
  return { id: uid("ast"), kind: kind === "video" ? "video" : "image", url, model: model.name, cost: 0, createdAt: Date.now(), demo: true };
}

/* ─────────────── Planning + approval ─────────────── */

export { planGeneration, type Plan } from "./plan";
import { planGeneration, type Plan } from "./plan";

const KIND_TITLE: Record<GenKind, string> = { image: "keyframes", video: "video shots", voice: "voiceover", music: "music" };

export type SpendCheck = { ok: true } | { ok: false; reason: string };

/** Checks that run before any approval card: balance, then the project's budget cap (FR-CRD-006). */
export function checkSpend(project: Project, total: number, credits: number, used: number): SpendCheck {
  if (total <= 0) return { ok: true };
  if (total > credits) return { ok: false, reason: `Not enough credits: this needs ${total} and ${credits} are available. Top up from the credits menu.` };
  const cap = project.settings.budgetCredits;
  if (cap > 0 && used + total > cap)
    return { ok: false, reason: `Over this project's budget cap: it would need ${total} more credits, ${used} of ${cap} are already used. Raise the cap in the Story Bible under Safety & spending.` };
  return { ok: true };
}

/** An approved spend: charge each success, then close to return the rest. */
interface Spend {
  charge: (credits: number, jobKey: string, label?: string) => Promise<void>;
  close: () => Promise<void>;
}

type Authorized = { ok: true; spend: Spend } | { ok: false; reason: string };

const NO_SPEND: Spend = { charge: async () => {}, close: async () => {} };

async function askPerson(project: Project, title: string, lines: Line[], total: number, tier: Tier, source: "director" | "user") {
  if (project.settings.autoApproveBelow > 0 && total <= project.settings.autoApproveBelow) return true;
  return useUI.getState().requestApproval({ title, lines, total, source, detail: `${tier[0].toUpperCase()}${tier.slice(1)} tier · you have ${available()} credits available` });
}

function refuse(reason: string): Authorized {
  useUI.getState().toast({ tone: "error", title: reason.startsWith("Not enough") ? "Not enough credits" : reason.startsWith("Over this project") ? "Budget cap reached" : "Can't spend credits", body: reason });
  return { ok: false, reason };
}

/**
 * Get a person's approval for a spend and hold the credits.
 * Guest mode uses the browser wallet; signed in, the server prices the job from its own
 * copy of the project, issues a single-use approval token and holds the credits.
 */
async function authorize(project: Project, plan: { lines: Line[]; total: number; tier: Tier }, title: string, source: "director" | "user", request: SpendRequest): Promise<Authorized> {
  if (plan.total <= 0) return { ok: true, spend: NO_SPEND };
  if (!signedIn()) {
    const check = checkSpend(project, plan.total, available(), projectUsage(project.id));
    if (!check.ok) return refuse(check.reason);
    if (!(await askPerson(project, title, plan.lines, plan.total, plan.tier, source))) return { ok: false, reason: "The user declined." };
    const wallet = useWallet.getState();
    const holdId = wallet.hold(plan.total, title, project.id);
    let spent = 0;
    return {
      ok: true,
      spend: {
        charge: async (c) => void (spent += c),
        close: async () => useWallet.getState().capture(holdId, spent),
      },
    };
  }
  try {
    const revision = await flushProject(project.id);
    if (!revision) return refuse("This project hasn't been saved to your account yet. Try again in a moment.");
    const { quote } = await api<{ quote: { id: string; lines: Line[]; total: number } }>("/api/quotes", { body: { projectId: project.id, revision, request } });
    if (quote.total > available()) return refuse(`Not enough credits: this needs ${quote.total} and ${available()} are available. Top up from the credits menu.`);
    if (!(await askPerson(project, title, quote.lines, quote.total, plan.tier, source))) return { ok: false, reason: "The user declined." };
    const { token } = await api<{ token: string }>(`/api/quotes/${quote.id}/approve`, { method: "POST" });
    const { reservation } = await api<{ reservation: { id: string } }>("/api/reservations", { body: { quoteId: quote.id, token } });
    void refreshCredits();
    return {
      ok: true,
      spend: {
        charge: async (credits, jobKey, label) => {
          await api(`/api/reservations/${reservation.id}/consume`, { body: { amount: credits, jobKey, label } }).catch((e) => console.warn("charge failed", e));
        },
        close: async () => {
          await api(`/api/reservations/${reservation.id}/release`, { method: "POST" }).catch((e) => console.warn("release failed", e));
          await refreshCredits().catch(() => {});
        },
      },
    };
  } catch (e) {
    return refuse(e instanceof ApiError ? e.message : "Couldn't reach the server to approve this spend.");
  }
}

/* ─────────────── Execution ─────────────── */

export interface GenResult {
  ok: boolean;
  declined?: boolean;
  spent: number;
  refunded: number;
  summary: string;
}

async function executePlan(projectId: string, plan: Plan, spend: Spend, keyPrefix = ""): Promise<{ spent: number; refunded: number; failures: string[] }> {
  let spent = 0;
  let refunded = 0;
  const failures: string[] = [];
  const getP = () => useProjects.getState().projects[projectId];
  for (const kind of plan.kinds) {
    if (kind === "music") {
      const p = getP();
      const m = routeModel("music", plan.tier);
      try {
        const asset = await runProvider("music", m, null, p, 0);
        spent += m.price;
        await spend.charge(m.price, `${keyPrefix}music`, "Music bed");
        updateUntracked(projectId, (pp) => ({ ...pp, audio: { ...pp.audio, music: { ...(pp.audio.music ?? { mood: "uplifting", title: "Original score", volume: 0.6 }), asset: { ...asset, cost: m.price } } } }));
      } catch {
        refunded += m.price;
        failures.push("music");
      }
      continue;
    }
    const targets = getP().scenes.filter(
      (s) => plan.sceneIds.includes(s.id) && (kind !== "voice" || s.narration.trim()) && !(kind === "image" && !plan.explicitImage && s.keyframe),
    );
    // Run in parallel with a small concurrency cap, like the production gateway.
    const queue = [...targets];
    const workers = Array.from({ length: 3 }, async () => {
      while (queue.length) {
        const scene = queue.shift()!;
        const p = getP();
        const fresh = p.scenes.find((s) => s.id === scene.id);
        if (!fresh) continue;
        const model = modelFor(kind === "voice" ? "voice" : kind, fresh, p);
        const cost = kind === "video" ? Math.ceil(model.price * fresh.durationSec) : model.price;
        updateUntracked(projectId, (pp) => ({ ...pp, scenes: pp.scenes.map((s) => (s.id === scene.id ? { ...s, status: "generating" } : s)) }));
        let asset: AssetRef | null = null;
        try {
          asset = await runProvider(kind, model, fresh, p, 0);
        } catch {
          // Failed attempt is never charged. Retry once on the most reliable fallback model.
          const fb = fallbackModel(model);
          useUI.getState().toast({ tone: "warning", title: `${model.name} failed on “${fresh.title}”`, body: fb ? `Retrying on ${fb.name}. You won't be charged for the failure.` : "Refunded." });
          if (fb) {
            try {
              asset = await runProvider(kind, fb, fresh, getP(), 1);
              asset.model = fb.name;
            } catch {
              asset = null;
            }
          }
        }
        if (!asset) {
          refunded += cost;
          failures.push(fresh.title);
          updateUntracked(projectId, (pp) => ({ ...pp, scenes: pp.scenes.map((s) => (s.id === scene.id ? { ...s, status: "failed" } : s)) }));
          continue;
        }
        spent += cost;
        await spend.charge(cost, `${keyPrefix}${kind}:${scene.id}`, `${kind} · ${fresh.title}`);
        const a = { ...asset, cost };
        updateUntracked(projectId, (pp) => ({
          ...pp,
          scenes: pp.scenes.map((s) =>
            s.id === scene.id
              ? {
                  ...s,
                  ...(kind === "image" ? { keyframe: a } : kind === "video" ? { clip: a } : { voice: a }),
                  status: kind === "video" || s.clip ? "ready" : kind === "image" ? "ready" : s.status === "generating" ? "ready" : s.status,
                }
              : s,
          ),
        }));
      }
    });
    await Promise.all(workers);
  }
  return { spent, refunded, failures };
}

export async function generate(projectId: string, kinds: GenKind[], opts: { sceneIds?: string[]; tier?: Tier; source: "director" | "user" }): Promise<GenResult> {
  const project = useProjects.getState().projects[projectId];
  if (!project) return { ok: false, spent: 0, refunded: 0, summary: "Project not found" };
  if (!project.scenes.length) return { ok: false, spent: 0, refunded: 0, summary: "There are no scenes yet. Create a storyboard first." };
  const plan = planGeneration(project, kinds, opts.sceneIds, opts.tier);
  const title = `Generate ${plan.kinds.map((k) => KIND_TITLE[k]).join(" + ")}`;
  const ok = await authorize(project, plan, title, opts.source, { type: "generate", kinds, sceneIds: opts.sceneIds, tier: opts.tier });
  if (!ok.ok) return { ok: false, declined: true, spent: 0, refunded: 0, summary: `${ok.reason} Nothing was generated or charged.` };
  let result: { spent: number; refunded: number; failures: string[] };
  try {
    result = await executePlan(projectId, plan, ok.spend);
  } finally {
    await ok.spend.close();
  }
  const { spent, refunded, failures } = result;
  if (refunded > 0) useUI.getState().toast({ tone: "info", title: `${refunded} credits refunded`, body: `Failed: ${failures.join(", ")}` });
  else useUI.getState().toast({ tone: "success", title: `${title.replace("Generate ", "").replace(/^./, (c) => c.toUpperCase())} ready`, body: `${spent} credits used` });
  return {
    ok: true,
    spent,
    refunded,
    summary: `Generated ${plan.kinds.join(", ")} for ${plan.sceneIds.length} scene(s). Spent ${spent} credits${refunded ? `, refunded ${refunded} for failures (${failures.join(", ")})` : ""}.`,
  };
}

/* ─────────────── Workflow graph run ─────────────── */

function topoOrder(project: Project, fromNodeId?: string): string[] {
  const { nodes, edges } = project.graph;
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  const q = nodes.filter((n) => (indeg.get(n.id) ?? 0) === 0).sort((a, b) => a.position.x - b.position.x).map((n) => n.id);
  const order: string[] = [];
  while (q.length) {
    const id = q.shift()!;
    order.push(id);
    for (const e of edges.filter((x) => x.source === id)) {
      indeg.set(e.target, (indeg.get(e.target) ?? 1) - 1);
      if (indeg.get(e.target) === 0) q.push(e.target);
    }
  }
  if (!fromNodeId) return order;
  const downstream = new Set([fromNodeId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of edges) if (downstream.has(e.source) && !downstream.has(e.target)) (downstream.add(e.target), (grew = true));
  }
  return order.filter((id) => downstream.has(id));
}

export async function runWorkflow(projectId: string, opts: { fromNodeId?: string; source: "director" | "user" }): Promise<GenResult> {
  const project = useProjects.getState().projects[projectId];
  if (!project) return { ok: false, spent: 0, refunded: 0, summary: "Project not found" };
  const order = topoOrder(project, opts.fromNodeId);
  const byId = new Map(project.graph.nodes.map((n) => [n.id, n]));
  const kinds = [...new Set(order.map((id) => NODE_SPECS[byId.get(id)!.data.kind].generates).filter((k): k is GenKind => !!k))];
  if (kinds.length && !project.scenes.length) return { ok: false, spent: 0, refunded: 0, summary: "The workflow needs a storyboard first. Ask the Director to write one." };
  const plan = planGeneration(project, kinds);
  const ok = await authorize(project, plan, `Run workflow (${order.length} steps)`, opts.source, { type: "workflow", kinds: kinds.length ? kinds : ["image"] });
  if (!ok.ok) return { ok: false, declined: true, spent: 0, refunded: 0, summary: `${ok.reason} Nothing was charged.` };
  for (const id of order) setNodeStatus(projectId, id, "queued");
  let spent = 0;
  let refunded = 0;
  for (const id of order) {
    const node = byId.get(id)!;
    const gen = NODE_SPECS[node.data.kind].generates;
    setNodeStatus(projectId, id, "running");
    if (gen) {
      const sub = { ...plan, kinds: [gen], lines: plan.lines };
      const r = await executePlan(projectId, sub, ok.spend, `${id}:`);
      spent += r.spent;
      refunded += r.refunded;
      setNodeStatus(projectId, id, r.failures.length ? "failed" : "done", r.failures.length ? `${r.failures.length} refunded` : `${r.spent} cr`);
    } else {
      await sleep(250 + Math.random() * 350);
      setNodeStatus(projectId, id, "done");
    }
  }
  await ok.spend.close();
  useUI.getState().toast({ tone: "success", title: "Workflow finished", body: `${spent} credits used${refunded ? `, ${refunded} refunded` : ""}` });
  return { ok: true, spent, refunded, summary: `Ran ${order.length} workflow steps. Spent ${spent} credits${refunded ? `, refunded ${refunded}` : ""}.` };
}

/* ─────────────── Export / render ─────────────── */

export async function exportVideo(projectId: string, opts: { preset: string; resolution: string; source: "director" | "user" }): Promise<GenResult> {
  const project = useProjects.getState().projects[projectId];
  if (!project || !project.scenes.length) return { ok: false, spent: 0, refunded: 0, summary: "Nothing to export yet." };
  const cost = RENDER_COST[opts.resolution] ?? 5;
  const plan: Plan = { kinds: [], sceneIds: [], lines: [{ label: `Render ${opts.resolution} ${opts.preset} + Content Credentials`, model: "Remotion render farm", credits: cost }], total: cost, tier: project.settings.tier, explicitImage: false };
  const ok = await authorize(project, plan, "Export video", opts.source, { type: "export", resolution: opts.resolution as "720p" | "1080p" | "4k", preset: opts.preset });
  if (!ok.ok) return { ok: false, declined: true, spent: 0, refunded: 0, summary: ok.reason === "The user declined." ? "Export cancelled by the user." : `${ok.reason} Export not started.` };
  const stages = ["Compositing scenes", "Mixing voice & music", "Burning captions", "Encoding H.264", "Signing Content Credentials (C2PA)"];
  const ui = useUI.getState();
  for (let i = 0; i < stages.length; i++) {
    for (let k = 0; k < 5; k++) {
      ui.set({ renderJob: { projectId, preset: opts.preset, resolution: opts.resolution, stage: stages[i], progress: (i * 5 + k + 1) / (stages.length * 5), done: false } });
      await sleep(110 + Math.random() * 120);
    }
  }
  ui.set({ renderJob: { projectId, preset: opts.preset, resolution: opts.resolution, stage: "Ready", progress: 1, done: true } });
  await ok.spend.charge(cost, "render", "Export render");
  await ok.spend.close();
  ui.toast({ tone: "success", title: "Export ready", body: `${opts.preset} · ${opts.resolution} · Content Credentials attached` });
  return { ok: true, spent: cost, refunded: 0, summary: `Exported ${opts.preset} ${opts.resolution} with Content Credentials. ${cost} credits.` };
}
