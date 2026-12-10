"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { temporal } from "zundo";
import type { Project, Selection, StudioTab, AssetRef, RunStatus } from "./types";
import type { CostLine } from "./cost";
import { uid } from "./project";

/* ───────────────────────── Projects (undoable, persisted) ───────────────────────── */

interface ProjectsState {
  projects: Record<string, Project>;
  order: string[];
  upsert: (p: Project) => void;
  update: (id: string, fn: (p: Project) => Project) => void;
  remove: (id: string) => void;
}

export const useProjects = create<ProjectsState>()(
  persist(
    temporal(
      (set) => ({
        projects: {},
        order: [],
        upsert: (p) =>
          set((s) => ({
            projects: { ...s.projects, [p.id]: p },
            order: [p.id, ...s.order.filter((x) => x !== p.id)],
          })),
        update: (id, fn) =>
          set((s) => {
            const cur = s.projects[id];
            if (!cur) return s;
            const next = fn(cur);
            if (next === cur) return s;
            return { projects: { ...s.projects, [id]: next } };
          }),
        remove: (id) =>
          set((s) => {
            const projects = { ...s.projects };
            delete projects[id];
            return { projects, order: s.order.filter((x) => x !== id) };
          }),
      }),
      { limit: 100, partialize: (s) => ({ projects: s.projects, order: s.order }) },
    ),
    { name: "kinora-projects", version: 1, partialize: (s) => ({ projects: s.projects, order: s.order }) },
  ),
);

/** Apply a change without recording an undo step (generation progress, run status). */
export function updateUntracked(id: string, fn: (p: Project) => Project) {
  const t = useProjects.temporal.getState();
  t.pause();
  useProjects.getState().update(id, fn);
  t.resume();
}

type GeneratedMedia = Map<string, { keyframe?: AssetRef; clip?: AssetRef; voice?: AssetRef; status: Project["scenes"][number]["status"] }>;

function collectMedia(): Map<string, GeneratedMedia> {
  const out = new Map<string, GeneratedMedia>();
  for (const p of Object.values(useProjects.getState().projects)) {
    const m: GeneratedMedia = new Map();
    for (const s of p.scenes) if (s.keyframe || s.clip || s.voice) m.set(s.id, { keyframe: s.keyframe, clip: s.clip, voice: s.voice, status: s.status });
    out.set(p.id, m);
  }
  return out;
}

function reapplyMedia(media: Map<string, GeneratedMedia>) {
  const t = useProjects.temporal.getState();
  t.pause();
  useProjects.setState((s) => {
    const projects = { ...s.projects };
    for (const [pid, m] of media) {
      const p = projects[pid];
      if (!p) continue;
      projects[pid] = {
        ...p,
        scenes: p.scenes.map((sc) => {
          const g = m.get(sc.id);
          // Generated media is paid for: undo restores text/structure but never throws media away.
          return g && !sc.keyframe && !sc.clip ? { ...sc, ...g } : sc;
        }),
      };
    }
    return { projects };
  });
  t.resume();
}

export function undo(steps = 1) {
  const media = collectMedia();
  useProjects.temporal.getState().undo(steps);
  reapplyMedia(media);
}

export function redo(steps = 1) {
  const media = collectMedia();
  useProjects.temporal.getState().redo(steps);
  reapplyMedia(media);
}

export function historyDepth(): number {
  return useProjects.temporal.getState().pastStates.length;
}

export function setNodeStatus(projectId: string, nodeId: string, status: RunStatus, note?: string) {
  updateUntracked(projectId, (p) => ({
    ...p,
    graph: { ...p.graph, nodes: p.graph.nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, status, note } } : n)) },
  }));
}

/* ───────────────────────── Wallet (credits ledger) ───────────────────────── */

export interface LedgerEntry {
  id: string;
  label: string;
  amount: number; // negative = spend
  kind: "grant" | "hold" | "capture" | "refund";
  at: number;
  projectId?: string;
}

interface WalletState {
  balance: number;
  held: number;
  ledger: LedgerEntry[];
  /** Credits captured per project, for budget caps (kept outside the project so undo can't erase spending). */
  spentByProject: Record<string, number>;
  hold: (amount: number, label: string, projectId?: string) => string;
  capture: (holdId: string, actual: number) => void;
  refund: (holdId: string, reason: string) => void;
}

export const useWallet = create<WalletState>()(
  persist(
    (set, get) => ({
      balance: 1500,
      held: 0,
      ledger: [{ id: "grant_welcome", label: "Welcome credits", amount: 1500, kind: "grant", at: Date.now() }],
      spentByProject: {},
      hold: (amount, label, projectId) => {
        const id = uid("hold");
        set((s) => ({ held: s.held + amount, ledger: [{ id, label, amount: -amount, kind: "hold" as const, at: Date.now(), projectId }, ...s.ledger].slice(0, 200) }));
        return id;
      },
      capture: (holdId, actual) => {
        const h = get().ledger.find((e) => e.id === holdId);
        if (!h) return;
        const amount = -h.amount;
        // Never charge more than was held (the approved quote).
        const charged = Math.min(Math.max(0, actual), amount);
        set((s) => ({
          held: Math.max(0, s.held - amount),
          balance: s.balance - charged,
          spentByProject: h.projectId ? { ...s.spentByProject, [h.projectId]: (s.spentByProject[h.projectId] ?? 0) + charged } : s.spentByProject,
          ledger: [{ id: uid("cap"), label: h.label, amount: -charged, kind: "capture" as const, at: Date.now(), projectId: h.projectId }, ...s.ledger.filter((e) => e.id !== holdId)].slice(0, 200),
        }));
      },
      refund: (holdId, reason) => {
        const h = get().ledger.find((e) => e.id === holdId);
        if (!h) return;
        set((s) => ({
          held: Math.max(0, s.held + h.amount),
          ledger: [{ id: uid("ref"), label: `Refunded: ${reason}`, amount: 0, kind: "refund" as const, at: Date.now() }, ...s.ledger.filter((e) => e.id !== holdId)].slice(0, 200),
        }));
      },
    }),
    { name: "kinora-wallet", version: 1 },
  ),
);

/* ───────────────────────── Account (signed-in mode) ───────────────────────── */

export interface ServerCredits {
  balance: number;
  reserved: number;
  available: number;
}

export interface ServerLedgerRow {
  id: number;
  kind: string;
  amount: number;
  reservedDelta: number;
  label: string | null;
  createdAt: string;
}

export interface AccountConfig {
  accounts: boolean;
  devInbox: boolean;
  providers: { google: boolean; apple: boolean };
}

interface AccountState {
  status: "loading" | "guest" | "signed-in";
  config: AccountConfig | null;
  user: { id: string; email: string; name: string; ageConfirmed: boolean } | null;
  credits: ServerCredits;
  ledger: ServerLedgerRow[];
  /** Server revision each local project was last saved at (per user). */
  revisions: Record<string, number>;
  revisionsUser: string | null;
  saving: number;
  syncError: string | null;
  set: (patch: Partial<AccountState>) => void;
}

export const useAccount = create<AccountState>()(
  persist(
    (set) => ({
      status: "loading",
      config: null,
      user: null,
      credits: { balance: 0, reserved: 0, available: 0 },
      ledger: [],
      revisions: {},
      revisionsUser: null,
      saving: 0,
      syncError: null,
      set: (patch) => set(patch),
    }),
    { name: "kinora-account", version: 1, partialize: (s) => ({ revisions: s.revisions, revisionsUser: s.revisionsUser }) },
  ),
);

export const signedIn = () => useAccount.getState().status === "signed-in";

/** Spendable credits: the server balance when signed in, the browser wallet in guest mode. */
export const available = () => {
  if (signedIn()) return useAccount.getState().credits.available;
  const w = useWallet.getState();
  return w.balance - w.held;
};

/** Credits spent on a project plus credits currently held for it. */
export function usageFrom(w: Pick<WalletState, "ledger" | "spentByProject">, projectId: string): number {
  const held = w.ledger.filter((e) => e.kind === "hold" && e.projectId === projectId).reduce((a, e) => a - e.amount, 0);
  return (w.spentByProject?.[projectId] ?? 0) + held;
}

export const projectUsage = (projectId: string) => usageFrom(useWallet.getState(), projectId);

/* ───────────────────────── UI state ───────────────────────── */

export interface ApprovalRequest {
  id: string;
  title: string;
  detail?: string;
  lines: CostLine[];
  total: number;
  source: "director" | "user";
  resolve: (approved: boolean) => void;
}

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone: "info" | "success" | "warning" | "error";
}

export interface RenderJob {
  projectId: string;
  progress: number;
  stage: string;
  done: boolean;
  preset: string;
  resolution: string;
}

interface UIState {
  dockOpen: boolean;
  tab: StudioTab;
  selection: Selection;
  exploreGenre: string | null;
  exploreQuery: string;
  approvals: ApprovalRequest[];
  toasts: Toast[];
  currentProjectId: string | null;
  playheadSec: number;
  seekRequest: { sec: number; n: number } | null;
  renderJob: RenderJob | null;
  set: (patch: Partial<UIState>) => void;
  select: (s: Selection) => void;
  toast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
  requestApproval: (r: Omit<ApprovalRequest, "id" | "resolve">) => Promise<boolean>;
  resolveApproval: (id: string, approved: boolean) => void;
  seek: (sec: number) => void;
}

export const useUI = create<UIState>()((set, get) => ({
  dockOpen: true,
  tab: "story",
  selection: {},
  exploreGenre: null,
  exploreQuery: "",
  approvals: [],
  toasts: [],
  currentProjectId: null,
  playheadSec: 0,
  seekRequest: null,
  renderJob: null,
  set: (patch) => set(patch),
  select: (selection) => set({ selection }),
  toast: (t) => {
    const id = uid("toast");
    set((s) => ({ toasts: [...s.toasts, { ...t, id }].slice(-4) }));
    setTimeout(() => get().dismissToast(id), 4200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  requestApproval: (r) =>
    new Promise<boolean>((resolve) => {
      const id = uid("apv");
      set((s) => ({ approvals: [...s.approvals, { ...r, id, resolve }] }));
    }),
  resolveApproval: (id, approved) => {
    const a = get().approvals.find((x) => x.id === id);
    if (!a) return;
    set((s) => ({ approvals: s.approvals.filter((x) => x.id !== id) }));
    a.resolve(approved);
  },
  seek: (sec) => set((s) => ({ seekRequest: { sec, n: (s.seekRequest?.n ?? 0) + 1 }, playheadSec: sec })),
}));
