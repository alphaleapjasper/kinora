/**
 * Saved provider connections (bring your own key) and credential resolution.
 *
 * Signed-in people save connections to their workspace; the key is sealed and only
 * this module ever opens it. Guests keep keys in their own browser and send them
 * with each request ("inline" credentials); the server uses them once and never
 * stores or logs them.
 */
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getProvider, type Capability } from "@/lib/providers/catalog";
import type { Db } from "../db";
import { auditLog, providerConnections } from "../db/schema";
import { AppError } from "../errors";
import { newId } from "../ids";
import { requireUser } from "../session";
import { keyHint, openSecret, sealSecret } from "./secrets";
import type { Credential } from "./http";

export interface ConnectionView {
  id: string;
  providerId: string;
  label: string;
  keyHint: string;
  baseUrl: string | null;
  via: "api_key" | "oauth";
  status: "ok" | "failed";
  lastError: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
}

const aad = (workspaceId: string, id: string) => `${workspaceId}:${id}`;

type Row = typeof providerConnections.$inferSelect;
const view = (r: Row): ConnectionView => ({
  id: r.id,
  providerId: r.providerId,
  label: r.label,
  keyHint: r.keyHint,
  baseUrl: r.baseUrl,
  via: r.via as ConnectionView["via"],
  status: r.status as ConnectionView["status"],
  lastError: r.lastError,
  lastCheckedAt: r.lastCheckedAt?.toISOString() ?? null,
  createdAt: r.createdAt.toISOString(),
});

export const MAX_CONNECTIONS = 30;

export async function listConnections(db: Db, workspaceId: string): Promise<ConnectionView[]> {
  const rows = await db.select().from(providerConnections).where(eq(providerConnections.workspaceId, workspaceId)).orderBy(desc(providerConnections.createdAt));
  return rows.map(view);
}

export async function createConnection(
  db: Db,
  i: { workspaceId: string; userId: string; providerId: string; key: string; baseUrl?: string | null; label?: string; via?: "api_key" | "oauth" },
): Promise<ConnectionView> {
  const def = getProvider(i.providerId);
  if (!def || def.status !== "available") throw new AppError("unknown_provider", "That provider isn't supported yet.");
  const existing = await listConnections(db, i.workspaceId);
  if (existing.length >= MAX_CONNECTIONS) throw new AppError("too_many_connections", `You can save up to ${MAX_CONNECTIONS} connections. Remove one first.`);
  const id = newId("conn");
  const [row] = await db
    .insert(providerConnections)
    .values({
      id,
      workspaceId: i.workspaceId,
      providerId: i.providerId,
      label: (i.label?.trim() || def.name).slice(0, 60),
      secretSealed: sealSecret(i.key, aad(i.workspaceId, id)),
      keyHint: keyHint(i.key),
      baseUrl: def.baseUrlEditable ? (i.baseUrl ?? null) : null,
      via: i.via ?? "api_key",
      status: "ok",
      lastCheckedAt: new Date(),
      createdBy: i.userId,
    })
    .returning();
  await db.insert(auditLog).values({ workspaceId: i.workspaceId, actorKind: "user", actorId: i.userId, action: "provider.connect", targetType: "provider_connection", targetId: id, meta: { providerId: i.providerId } });
  return view(row);
}

export async function deleteConnection(db: Db, i: { workspaceId: string; userId: string; id: string }): Promise<void> {
  const gone = await db
    .delete(providerConnections)
    .where(and(eq(providerConnections.id, i.id), eq(providerConnections.workspaceId, i.workspaceId)))
    .returning({ id: providerConnections.id, providerId: providerConnections.providerId });
  if (!gone.length) throw new AppError("not_found", "That connection doesn't exist.", 404);
  await db.insert(auditLog).values({ workspaceId: i.workspaceId, actorKind: "user", actorId: i.userId, action: "provider.disconnect", targetType: "provider_connection", targetId: i.id, meta: { providerId: gone[0].providerId } });
}

export async function recordCheck(db: Db, workspaceId: string, id: string, ok: boolean, error?: string) {
  await db
    .update(providerConnections)
    .set({ status: ok ? "ok" : "failed", lastError: ok ? null : (error ?? "").slice(0, 300), lastCheckedAt: new Date() })
    .where(and(eq(providerConnections.id, id), eq(providerConnections.workspaceId, workspaceId)));
}

/** Load a saved connection and open its key. Only call this right before talking to the provider. */
export async function loadCredential(db: Db, workspaceId: string, id: string): Promise<Credential & { connectionId: string }> {
  const [row] = await db.select().from(providerConnections).where(and(eq(providerConnections.id, id), eq(providerConnections.workspaceId, workspaceId)));
  if (!row) throw new AppError("connection_missing", "That provider connection was removed. Pick another in Settings → Models.", 404);
  let key: string;
  try {
    key = openSecret(row.secretSealed, aad(workspaceId, id));
  } catch {
    throw new AppError("connection_unreadable", "This connection's key can't be read (the server's secrets key changed). Connect the provider again.", 409);
  }
  return { connectionId: id, providerId: row.providerId, key, baseUrl: row.baseUrl ?? undefined };
}

/** Does this workspace have a saved connection that can do this? Used before waiving credits. */
export async function connectionSupports(db: Db, workspaceId: string, id: string, cap: Capability): Promise<{ providerId: string; label: string } | null> {
  const [row] = await db
    .select({ providerId: providerConnections.providerId, label: providerConnections.label })
    .from(providerConnections)
    .where(and(eq(providerConnections.id, id), eq(providerConnections.workspaceId, workspaceId)));
  if (!row) return null;
  return getProvider(row.providerId)?.capabilities.includes(cap) ? row : null;
}

/* ───────────── Request-side credential references ───────────── */

export const credentialRef = z.union([
  z.object({ connectionId: z.string().min(1).max(64) }),
  z.object({ providerId: z.string().min(1).max(40), key: z.string().max(4096), baseUrl: z.string().max(500).optional() }),
]);
export type CredentialRef = z.infer<typeof credentialRef>;

/** Turn what the browser sent into a usable credential. Saved connections need the owner's session. */
export async function resolveCredential(req: Request, ref: CredentialRef): Promise<Credential & { connectionId?: string; workspaceId?: string; db?: Db }> {
  if ("connectionId" in ref) {
    const u = await requireUser(req);
    const cred = await loadCredential(u.db, u.workspaceId, ref.connectionId);
    return { ...cred, workspaceId: u.workspaceId, db: u.db };
  }
  const def = getProvider(ref.providerId);
  if (!def || def.status !== "available") throw new AppError("unknown_provider", "That provider isn't supported yet.");
  if (!ref.key && !def.baseUrlEditable) throw new AppError("missing_key", `Add your ${def.name} key in Settings → Models.`);
  return { providerId: ref.providerId, key: ref.key, baseUrl: ref.baseUrl };
}
