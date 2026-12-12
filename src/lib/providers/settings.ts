"use client";

/**
 * The person's model settings: which provider accounts are connected, and for each
 * capability (Director, keyframes, video, voice, music) whether Kinora credits or
 * one of their own accounts pays.
 *
 * Signed in, connections live in the workspace (key sealed on the server). As a
 * guest, keys live only in this browser's storage and go to Kinora's server with
 * each request, which uses them once and never stores them.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "../account";
import { useAccount } from "../store";
import type { GenKind } from "../cost";
import { getProvider, type ByokRoute, type Capability } from "./catalog";

export interface Connection {
  id: string;
  providerId: string;
  label: string;
  keyHint: string;
  baseUrl: string | null;
  status: "ok" | "failed";
  lastError: string | null;
  /** "account": saved to the workspace. "browser": the key is in this browser only. */
  where: "account" | "browser";
}

interface LocalConnection extends Connection {
  key: string;
}

export interface Route {
  connectionId: string;
  model: string;
}

export interface TestOutcome {
  ok: boolean;
  message: string;
  balance?: string;
  models?: Partial<Record<Capability, string[]>>;
}

export type CredentialRef = { connectionId: string } | { providerId: string; key: string; baseUrl?: string };

interface ModelSettingsState {
  local: LocalConnection[];
  account: Connection[];
  routes: Partial<Record<Capability, Route>>;
  /** Live model ids learned from the last successful test, per connection. */
  liveModels: Record<string, Partial<Record<Capability, string[]>>>;
  checks: Record<string, { ok: boolean; message: string; balance?: string; at: number }>;
  setRoute: (cap: Capability, route: Route | null) => void;
}

export const useModelSettings = create<ModelSettingsState>()(
  persist(
    (set) => ({
      local: [],
      account: [],
      routes: {},
      liveModels: {},
      checks: {},
      setRoute: (cap, route) =>
        set((s) => {
          const routes = { ...s.routes };
          if (route) routes[cap] = route;
          else delete routes[cap];
          return { routes };
        }),
    }),
    {
      name: "kinora-models",
      version: 1,
      // Account connections are reloaded from the server; only browser keys and choices persist here.
      partialize: (s) => ({ local: s.local, routes: s.routes, liveModels: s.liveModels }),
    },
  ),
);

const signedIn = () => useAccount.getState().status === "signed-in";

export function allConnections(s = useModelSettings.getState()): Connection[] {
  // Strip browser keys: a Connection never carries a secret.
  return [...s.account, ...s.local.map((c) => ({ id: c.id, providerId: c.providerId, label: c.label, keyHint: c.keyHint, baseUrl: c.baseUrl, status: c.status, lastError: c.lastError, where: c.where }))];
}

/** The credential reference the server needs for a connection. Browser keys travel inline. */
export function credentialFor(connectionId: string): CredentialRef | null {
  const s = useModelSettings.getState();
  const local = s.local.find((c) => c.id === connectionId);
  if (local) return { providerId: local.providerId, key: local.key, ...(local.baseUrl ? { baseUrl: local.baseUrl } : {}) };
  return s.account.some((c) => c.id === connectionId) ? { connectionId } : null;
}

export interface ActiveRoute extends ByokRoute {
  providerName: string;
  credential: CredentialRef;
}

/** The person's own account for a capability, or null when Kinora credits pay. */
export function activeRoute(cap: Capability): ActiveRoute | null {
  const s = useModelSettings.getState();
  const r = s.routes[cap];
  if (!r?.model) return null;
  const conn = allConnections(s).find((c) => c.id === r.connectionId);
  const credential = conn && credentialFor(conn.id);
  if (!conn || !credential) return null;
  const def = getProvider(conn.providerId);
  if (!def?.capabilities.includes(cap)) return null;
  return { connectionId: conn.id, providerId: conn.providerId, model: r.model, providerName: conn.label || def.name, credential };
}

/** The model to start with: a catalog pick the account can use, else the catalog default, else its first live model. */
export function suggestedModel(connectionId: string, cap: Capability): string {
  const s = useModelSettings.getState();
  const conn = allConnections(s).find((c) => c.id === connectionId);
  const def = conn && getProvider(conn.providerId);
  if (!def) return "";
  const live = s.liveModels[connectionId]?.[cap] ?? [];
  const catalog = def.models[cap]?.map((m) => m.id) ?? [];
  return catalog.find((m) => live.includes(m)) ?? catalog[0] ?? live[0] ?? "";
}

/** Own-account routes for generation kinds, in the shape plans and quotes use. */
export function byokRoutes(kinds: GenKind[]): { pricing: Partial<Record<GenKind, { model: string; billedTo: string }>>; routes: Partial<Record<GenKind, ByokRoute>> } {
  const pricing: Partial<Record<GenKind, { model: string; billedTo: string }>> = {};
  const routes: Partial<Record<GenKind, ByokRoute>> = {};
  for (const k of new Set<GenKind>([...kinds, "image"])) {
    const r = activeRoute(k);
    if (!r) continue;
    pricing[k] = { model: r.model, billedTo: r.providerName };
    routes[k] = { connectionId: r.connectionId, providerId: r.providerId, model: r.model };
  }
  return { pricing, routes };
}

/* ───────────── Actions ───────────── */

export async function loadAccountConnections(): Promise<void> {
  if (!signedIn()) {
    useModelSettings.setState({ account: [] });
    return;
  }
  const r = await api<{ connections: (Omit<Connection, "where"> & { via: string })[] }>("/api/connections");
  useModelSettings.setState({ account: r.connections.map((c) => ({ ...c, where: "account" as const })) });
}

export async function testCredential(credential: CredentialRef): Promise<TestOutcome> {
  return api<TestOutcome>("/api/connections/test", { body: { credential } });
}

function remember(id: string, t: TestOutcome) {
  useModelSettings.setState((s) => ({
    checks: { ...s.checks, [id]: { ok: t.ok, message: t.message, balance: t.balance, at: Date.now() } },
    liveModels: t.models ? { ...s.liveModels, [id]: t.models } : s.liveModels,
  }));
}

/** Connect a provider: test the key, then save it (to the account when signed in, else this browser). */
export async function connectProvider(input: { providerId: string; key: string; baseUrl?: string; label?: string; via?: "api_key" | "oauth" }): Promise<{ id: string; test: TestOutcome }> {
  const def = getProvider(input.providerId);
  const key = input.key.trim();
  const baseUrl = input.baseUrl?.trim() || undefined;
  if (signedIn()) {
    const r = await api<{ connection: Omit<Connection, "where">; test: TestOutcome }>("/api/connections", { body: { ...input, key, baseUrl } });
    useModelSettings.setState((s) => ({ account: [{ ...r.connection, where: "account" }, ...s.account] }));
    remember(r.connection.id, r.test);
    return { id: r.connection.id, test: r.test };
  }
  const test = await testCredential({ providerId: input.providerId, key, ...(baseUrl ? { baseUrl } : {}) });
  if (!test.ok) throw new Error(test.message);
  const id = `local_${crypto.randomUUID().slice(0, 12)}`;
  const conn: LocalConnection = {
    id,
    providerId: input.providerId,
    label: input.label?.trim() || def?.name || input.providerId,
    keyHint: key.length >= 8 ? key.slice(-4) : "",
    baseUrl: baseUrl ?? null,
    status: "ok",
    lastError: null,
    where: "browser",
    key,
  };
  useModelSettings.setState((s) => ({ local: [conn, ...s.local] }));
  remember(id, test);
  return { id, test };
}

export async function recheck(connectionId: string): Promise<TestOutcome> {
  const credential = credentialFor(connectionId);
  if (!credential) throw new Error("That connection is gone.");
  const t = await testCredential(credential);
  remember(connectionId, t);
  return t;
}

export async function disconnect(connectionId: string): Promise<void> {
  const s = useModelSettings.getState();
  if (s.account.some((c) => c.id === connectionId)) await api(`/api/connections/${encodeURIComponent(connectionId)}`, { method: "DELETE" });
  useModelSettings.setState((st) => ({
    local: st.local.filter((c) => c.id !== connectionId),
    account: st.account.filter((c) => c.id !== connectionId),
    routes: Object.fromEntries(Object.entries(st.routes).filter(([, r]) => r?.connectionId !== connectionId)),
  }));
}

/** Move a browser-only key into the signed-in account (sealed on the server), keeping the choices that used it. */
export async function moveToAccount(connectionId: string): Promise<void> {
  const local = useModelSettings.getState().local.find((c) => c.id === connectionId);
  if (!local) return;
  const { id } = await connectProvider({ providerId: local.providerId, key: local.key, baseUrl: local.baseUrl ?? undefined, label: local.label });
  useModelSettings.setState((st) => ({
    local: st.local.filter((c) => c.id !== connectionId),
    routes: Object.fromEntries(Object.entries(st.routes).map(([cap, r]) => [cap, r?.connectionId === connectionId ? { ...r, connectionId: id } : r])),
  }));
}
