"use client";

/**
 * Signed-in mode: accounts, server storage and the server credit ledger.
 *
 * Guest mode (no database on the server, or not signed in) keeps everything in this
 * browser exactly as before. Signed in, every project edit is saved to the server
 * within ~1.5 s on top of the last known revision (TR-CMD-011); a stale save gets the
 * server's copy back, and the local version is kept as a "conflict copy".
 */
import { createAuthClient } from "better-auth/react";
import { magicLinkClient } from "better-auth/client/plugins";
import type { Project } from "./types";
import { uid } from "./project";
import { useAccount, useProjects, useUI, type AccountConfig, type ServerCredits, type ServerLedgerRow } from "./store";

export const authClient = createAuthClient({ plugins: [magicLinkClient()] });

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public data?: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(path, {
    method: init?.method ?? (init?.body !== undefined ? "POST" : "GET"),
    headers: init?.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
  });
  const j = (await res.json().catch(() => ({}))) as { error?: { code: string; message: string } } & Record<string, unknown>;
  if (!res.ok) throw new ApiError(j.error?.code ?? `http_${res.status}`, j.error?.message ?? `Request failed (${res.status})`, res.status, j);
  return j as T;
}

/* ───────────── Session ───────────── */

let started = false;

/** Called once by the app shell after hydration. */
export async function startAccount() {
  if (started) return;
  started = true;
  const acc = useAccount.getState();
  try {
    const config = await api<AccountConfig & { liveGeneration: boolean }>("/api/config");
    acc.set({ config });
    if (!config.accounts) return acc.set({ status: "guest" });
    await loadMe();
  } catch {
    acc.set({ status: "guest" });
  }
}

async function loadMe() {
  const acc = useAccount.getState();
  try {
    const me = await api<{ user: { id: string; email: string; name: string; ageConfirmed: boolean }; credits: ServerCredits }>("/api/me");
    if (acc.revisionsUser !== me.user.id) acc.set({ revisions: {}, revisionsUser: me.user.id });
    acc.set({ status: "signed-in", user: me.user, credits: me.credits });
    if (!me.user.ageConfirmed && localStorage.getItem("kinora-age-ok") === "1") await confirmAge();
    if (useAccount.getState().user?.ageConfirmed) await afterSignIn();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) acc.set({ status: "guest", user: null });
    else throw e;
  }
}

export async function confirmAge() {
  await api("/api/me/confirm-age", { body: { confirm: true } });
  localStorage.removeItem("kinora-age-ok");
  const u = useAccount.getState().user;
  if (u) useAccount.getState().set({ user: { ...u, ageConfirmed: true } });
  await afterSignIn();
}

async function afterSignIn() {
  await refreshCredits();
  await pullProjects();
  subscribeToEdits();
  await pushUnsynced();
}

export async function sendMagicLink(email: string) {
  localStorage.setItem("kinora-age-ok", "1");
  const r = await authClient.signIn.magicLink({ email, callbackURL: "/app" });
  if (r.error) throw new Error(r.error.message ?? "Couldn't send the link.");
}

export async function signInWithProvider(provider: "google" | "apple") {
  localStorage.setItem("kinora-age-ok", "1");
  await authClient.signIn.social({ provider, callbackURL: "/app" });
}

/** Sign out. Projects saved to the account are removed from this browser; unsaved guest work stays. */
export async function signOut() {
  await flushAll();
  await authClient.signOut();
  const { revisions } = useAccount.getState();
  const store = useProjects.getState();
  applyingRemote = true;
  for (const id of Object.keys(revisions)) if (store.projects[id]) useProjects.getState().remove(id);
  applyingRemote = false;
  useProjects.temporal.getState().clear();
  useAccount.getState().set({ status: "guest", user: null, credits: { balance: 0, reserved: 0, available: 0 }, ledger: [], revisions: {}, revisionsUser: null });
  // A full reload drops every in-memory trace of the signed-in session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/app");
}

export async function refreshCredits() {
  if (useAccount.getState().status !== "signed-in") return;
  const r = await api<{ credits: ServerCredits; ledger: ServerLedgerRow[] }>("/api/credits");
  useAccount.getState().set({ credits: r.credits, ledger: r.ledger });
}

/* ───────────── Sync ───────────── */

let applyingRemote = false;
let subscribed = false;
const dirty = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
const inflight = new Map<string, Promise<number | null>>();

const setRevision = (id: string, rev: number) => useAccount.getState().set({ revisions: { ...useAccount.getState().revisions, [id]: rev } });

/** Put a project into the local store without an undo step or a re-save. */
function applyRemote(doc: Project) {
  applyingRemote = true;
  const t = useProjects.temporal.getState();
  t.pause();
  const s = useProjects.getState();
  if (s.projects[doc.id]) s.update(doc.id, () => doc);
  else useProjects.setState({ projects: { ...s.projects, [doc.id]: doc }, order: [...s.order, doc.id] });
  t.resume();
  applyingRemote = false;
}

function subscribeToEdits() {
  if (subscribed) return;
  subscribed = true;
  useProjects.subscribe((s, prev) => {
    if (applyingRemote || useAccount.getState().status !== "signed-in") return;
    for (const id of Object.keys(s.projects)) if (s.projects[id] !== prev.projects[id]) dirty.add(id);
    if (dirty.size) schedule();
  });
  window.addEventListener("beforeunload", () => void flushAll());
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flushAll(), 1500);
}

export async function flushAll() {
  if (timer) clearTimeout(timer);
  timer = null;
  for (const id of [...dirty]) await flushProject(id);
}

/** Save one project now (if it changed) and return its server revision. */
export async function flushProject(id: string): Promise<number | null> {
  if (useAccount.getState().status !== "signed-in") return null;
  const running = inflight.get(id);
  if (running) await running;
  if (!dirty.has(id) && useAccount.getState().revisions[id]) return useAccount.getState().revisions[id];
  const p = save(id).finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}

async function save(id: string): Promise<number | null> {
  dirty.delete(id);
  const doc = useProjects.getState().projects[id];
  if (!doc) return null;
  const acc = useAccount.getState();
  const base = acc.revisions[id] ?? 0;
  acc.set({ saving: acc.saving + 1 });
  try {
    const r = await api<{ revision: number }>(`/api/projects/${id}`, { method: "PUT", body: { doc, baseRevision: base } });
    setRevision(id, r.revision);
    useAccount.getState().set({ syncError: null });
    return r.revision;
  } catch (e) {
    if (e instanceof ApiError && e.code === "conflict") return resolveConflict(doc, e.data as { revision: number; doc: Project });
    if (e instanceof ApiError && (e.code === "in_trash" || e.code === "id_taken")) return null;
    dirty.add(id);
    useAccount.getState().set({ syncError: e instanceof Error ? e.message : "Couldn't save" });
    schedule();
    return null;
  } finally {
    useAccount.getState().set({ saving: Math.max(0, useAccount.getState().saving - 1) });
  }
}

/** Someone saved first: take the server's version and keep ours as a copy (nothing is lost). */
function resolveConflict(local: Project, server: { revision: number; doc: Project }): number {
  const copy: Project = { ...local, id: uid("prj"), title: `${local.title} (conflict copy)`, updatedAt: Date.now() };
  applyRemote(server.doc);
  setRevision(server.doc.id, server.revision);
  useProjects.getState().upsert(copy);
  useUI.getState().toast({ tone: "warning", title: "Changed on another device", body: `Loaded the latest “${server.doc.title}”. Your version is kept as “${copy.title}”.` });
  return server.revision;
}

/** Download projects that are new or newer on the server. */
export async function pullProjects() {
  const { projects } = await api<{ projects: { id: string; revision: number }[] }>("/api/projects");
  const known = useAccount.getState().revisions;
  for (const p of projects) {
    if (known[p.id] === p.revision && useProjects.getState().projects[p.id]) continue;
    const r = await api<{ revision: number; doc: Project }>(`/api/projects/${p.id}`);
    applyRemote(r.doc);
    setRevision(p.id, r.revision);
  }
}

/** First sign-in: upload projects made as a guest in this browser. */
async function pushUnsynced() {
  const known = useAccount.getState().revisions;
  for (const id of useProjects.getState().order) if (!known[id]) dirty.add(id);
  await flushAll();
}

/* ───────────── Trash and history ───────────── */

export async function trashOnServer(id: string) {
  if (useAccount.getState().status !== "signed-in" || !useAccount.getState().revisions[id]) return false;
  dirty.delete(id);
  await api(`/api/projects/${id}`, { method: "DELETE" });
  const { [id]: _gone, ...rest } = useAccount.getState().revisions;
  void _gone;
  useAccount.getState().set({ revisions: rest });
  return true;
}

export interface TrashItem {
  id: string;
  title: string;
  format: string;
  deletedAt: string;
}

export const listTrash = () => api<{ projects: TrashItem[] }>("/api/projects?trash=1").then((r) => r.projects);

export async function restoreFromTrash(id: string) {
  const r = await api<{ revision: number; doc: Project }>(`/api/projects/${id}/restore`, { method: "POST" });
  applyRemote(r.doc);
  setRevision(id, r.revision);
  useProjects.getState().upsert(useProjects.getState().projects[id]);
  return r.doc;
}

export interface RevisionItem {
  revision: number;
  label: string | null;
  actor: string;
  createdAt: string;
  title: string;
  scenes: number;
}

export async function listRevisions(id: string) {
  await flushProject(id);
  return api<{ revisions: RevisionItem[] }>(`/api/projects/${id}/revisions`).then((r) => r.revisions);
}

export async function restoreRevision(id: string, revision: number) {
  await flushProject(id);
  const r = await api<{ revision: number; doc: Project }>(`/api/projects/${id}/revisions/${revision}/restore`, { method: "POST" });
  // Restoring is undoable locally like any edit.
  applyingRemote = true;
  useProjects.getState().update(id, () => r.doc);
  applyingRemote = false;
  setRevision(id, r.revision);
  return r.doc;
}
