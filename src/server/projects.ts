/**
 * Server-side projects (FR-ACC-005, FR-ACC-010, FR-ACC-011, TR-CMD-007, TR-CMD-008, TR-CMD-012).
 *
 * Single writer per project with optimistic revisions: a save names the revision it
 * was based on, and a stale base gets a conflict with the server's copy. Every save
 * is kept as a revision, so any version can be restored (as a new revision).
 */
import { and, desc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Project } from "@/lib/types";
import type { Db } from "./db";
import { auditLog, projectRevisions, projects } from "./db/schema";
import { AppError } from "./errors";

export const MAX_DOC_BYTES = 4 * 1024 * 1024;
export const TRASH_DAYS = 30;
export const REVISION_RETENTION_DAYS = 90;

/** Shape check for documents coming from the browser. Unknown fields pass through. */
const docSchema = z
  .object({
    id: z.string().min(3).max(64),
    title: z.string().max(200),
    format: z.enum(["short", "reel", "drama", "kids", "ad", "explainer", "music", "story"]),
    aspect: z.enum(["9:16", "16:9", "1:1"]),
    scenes: z.array(z.object({ id: z.string(), title: z.string(), durationSec: z.number().min(0.5).max(60) }).passthrough()).max(200),
    bible: z.object({ cast: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()).max(50) }).passthrough(),
    settings: z.object({ tier: z.string(), kidsSafe: z.boolean(), budgetCredits: z.number().int().min(0), autoApproveBelow: z.number().int().min(0) }).passthrough(),
  })
  .passthrough();

export function validateDoc(doc: unknown): Project {
  const size = JSON.stringify(doc ?? null).length;
  if (size > MAX_DOC_BYTES) throw new AppError("doc_too_large", "This project is too large to save.", 413);
  const parsed = docSchema.safeParse(doc);
  if (!parsed.success) throw new AppError("invalid_doc", `Project data is invalid: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`, 422);
  return parsed.data as unknown as Project;
}

export type SaveResult = { ok: true; revision: number } | { ok: false; conflict: true; revision: number; doc: Project };

export async function listProjects(db: Db, workspaceId: string, opts: { trash?: boolean } = {}) {
  return db
    .select({ id: projects.id, title: projects.title, format: projects.format, revision: projects.revision, updatedAt: projects.updatedAt, deletedAt: projects.deletedAt })
    .from(projects)
    .where(and(eq(projects.workspaceId, workspaceId), opts.trash ? isNotNull(projects.deletedAt) : isNull(projects.deletedAt)))
    .orderBy(desc(projects.updatedAt));
}

export async function getProject(db: Db, workspaceId: string, id: string) {
  const [p] = await db.select().from(projects).where(and(eq(projects.id, id), eq(projects.workspaceId, workspaceId)));
  if (!p) throw new AppError("not_found", "Project not found.", 404);
  return p;
}

/** Save a whole document on top of `baseRevision` (0 = create). */
export async function saveProject(
  db: Db,
  i: { workspaceId: string; userId: string; doc: unknown; baseRevision: number; actor?: "user" | "director" | "system"; label?: string | null },
): Promise<SaveResult> {
  const doc = validateDoc(i.doc);
  return db.transaction(async (tx) => {
    const [cur] = await tx.select().from(projects).where(eq(projects.id, doc.id)).for("update");
    if (cur && cur.workspaceId !== i.workspaceId) throw new AppError("id_taken", "A project with this ID belongs to someone else.", 409);
    if (cur?.deletedAt) throw new AppError("in_trash", "This project is in the Trash. Restore it first.", 409);
    const current = cur?.revision ?? 0;
    if (current !== i.baseRevision) return { ok: false, conflict: true, revision: current, doc: cur!.doc };
    const revision = current + 1;
    const now = new Date();
    const fields = { title: doc.title, format: doc.format, kidsSafe: doc.settings.kidsSafe, revision, doc, templateId: doc.templateId ?? null, remixOfProjectId: doc.remixOf ?? null, updatedAt: now };
    if (cur) await tx.update(projects).set(fields).where(eq(projects.id, doc.id));
    else await tx.insert(projects).values({ id: doc.id, workspaceId: i.workspaceId, createdBy: i.userId, createdAt: now, ...fields });
    await tx.insert(projectRevisions).values({ projectId: doc.id, revision, doc, actor: i.actor ?? "user", userId: i.userId, label: i.label ?? null, createdAt: now });
    return { ok: true, revision };
  });
}

/** Move to Trash; recoverable for 30 days (FR-ACC-010). */
export async function trashProject(db: Db, i: { workspaceId: string; userId: string; id: string }) {
  await getProject(db, i.workspaceId, i.id);
  await db.update(projects).set({ deletedAt: new Date() }).where(and(eq(projects.id, i.id), eq(projects.workspaceId, i.workspaceId)));
  await db.insert(auditLog).values({ workspaceId: i.workspaceId, actorKind: "user", actorId: i.userId, action: "project.trash", targetType: "project", targetId: i.id });
}

export async function restoreFromTrash(db: Db, i: { workspaceId: string; userId: string; id: string }) {
  const p = await getProject(db, i.workspaceId, i.id);
  if (!p.deletedAt) return p;
  await db.update(projects).set({ deletedAt: null, updatedAt: new Date() }).where(eq(projects.id, i.id));
  await db.insert(auditLog).values({ workspaceId: i.workspaceId, actorKind: "user", actorId: i.userId, action: "project.restore", targetType: "project", targetId: i.id });
  return getProject(db, i.workspaceId, i.id);
}

/** Permanently delete projects that have been in the Trash longer than 30 days (TR-DB-003). */
export async function purgeTrash(db: Db, now = new Date()) {
  const cutoff = new Date(now.getTime() - TRASH_DAYS * 86_400_000);
  const gone = await db.delete(projects).where(and(isNotNull(projects.deletedAt), lt(projects.deletedAt, cutoff))).returning({ id: projects.id });
  return gone.length;
}

export async function listRevisions(db: Db, workspaceId: string, projectId: string, limit = 100) {
  await getProject(db, workspaceId, projectId);
  return db
    .select({ revision: projectRevisions.revision, label: projectRevisions.label, actor: projectRevisions.actor, createdAt: projectRevisions.createdAt, title: sql<string>`${projectRevisions.doc}->>'title'`, scenes: sql<number>`jsonb_array_length(${projectRevisions.doc}->'scenes')` })
    .from(projectRevisions)
    .where(eq(projectRevisions.projectId, projectId))
    .orderBy(desc(projectRevisions.revision))
    .limit(limit);
}

export async function nameRevision(db: Db, i: { workspaceId: string; projectId: string; revision: number; label: string }) {
  await getProject(db, i.workspaceId, i.projectId);
  await db
    .update(projectRevisions)
    .set({ label: i.label.slice(0, 80) })
    .where(and(eq(projectRevisions.projectId, i.projectId), eq(projectRevisions.revision, i.revision)));
}

/**
 * Generated media is paid for: a restored version keeps media generated since then
 * for scenes that still exist and lack it in the old version (FR-UX-004).
 */
export function keepMedia(old: Project, current: Project): Project {
  const media = new Map(current.scenes.map((s) => [s.id, s]));
  return {
    ...old,
    scenes: old.scenes.map((s) => {
      const c = media.get(s.id);
      if (!c) return s;
      return { ...s, keyframe: s.keyframe ?? c.keyframe, clip: s.clip ?? c.clip, voice: s.voice ?? c.voice };
    }),
    audio: { ...old.audio, music: old.audio.music && !old.audio.music.asset && current.audio.music?.asset ? { ...old.audio.music, asset: current.audio.music.asset } : old.audio.music },
  };
}

/** Restore an old version as a new revision; history is never rewritten (TR-CMD-012). */
export async function restoreRevision(db: Db, i: { workspaceId: string; userId: string; projectId: string; revision: number }) {
  const cur = await getProject(db, i.workspaceId, i.projectId);
  const [old] = await db
    .select()
    .from(projectRevisions)
    .where(and(eq(projectRevisions.projectId, i.projectId), eq(projectRevisions.revision, i.revision)));
  if (!old) throw new AppError("not_found", "That version doesn't exist.", 404);
  const doc = { ...keepMedia(old.doc, cur.doc), id: cur.id, updatedAt: Date.now() };
  const r = await saveProject(db, { workspaceId: i.workspaceId, userId: i.userId, doc, baseRevision: cur.revision, actor: "user", label: `Restored version ${i.revision}` });
  if (!r.ok) throw new AppError("conflict", "The project changed while restoring. Try again.", 409, true);
  return { revision: r.revision, doc };
}

/** Drop unnamed revisions older than the retention window, always keeping the latest. */
export async function pruneRevisions(db: Db, now = new Date(), days = REVISION_RETENTION_DAYS) {
  const cutoff = new Date(now.getTime() - days * 86_400_000);
  const res = await db
    .delete(projectRevisions)
    .where(
      and(
        isNull(projectRevisions.label),
        lt(projectRevisions.createdAt, cutoff),
        sql`${projectRevisions.revision} < (select p.revision from projects p where p.id = ${projectRevisions.projectId})`,
      ),
    )
    .returning({ r: projectRevisions.revision });
  return res.length;
}
