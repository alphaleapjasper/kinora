import { and, asc, eq } from "drizzle-orm";
import type { Db } from "./db";
import { auditLog, user as userTable, workspaceMembers, workspaces } from "./db/schema";
import { grant } from "./ledger";
import { newId } from "./ids";

/** Credits every new workspace starts with (PRD §14: Free plan, 300 welcome credits). */
export const welcomeCredits = () => Number(process.env.KINORA_WELCOME_CREDITS ?? 300);

/**
 * Every user gets a personal workspace on sign-up, with a credit account and the
 * welcome grant (FR-ACC-003). Safe to call repeatedly.
 */
export async function ensurePersonalWorkspace(db: Db, u: { id: string; name?: string | null; email: string }) {
  const [existing] = await db
    .select({ id: workspaces.id, plan: workspaces.plan, name: workspaces.name })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(and(eq(workspaceMembers.userId, u.id), eq(workspaceMembers.role, "owner")))
    .orderBy(asc(workspaces.createdAt))
    .limit(1);
  if (existing) return existing;
  const id = newId("ws");
  const name = `${(u.name || u.email.split("@")[0]).slice(0, 40)}'s studio`;
  await db.transaction(async (tx) => {
    await tx.insert(workspaces).values({ id, name, ownerId: u.id });
    await tx.insert(workspaceMembers).values({ workspaceId: id, userId: u.id, role: "owner" });
    await tx.insert(auditLog).values({ workspaceId: id, actorKind: "system", actorId: u.id, action: "workspace.create", targetType: "workspace", targetId: id });
  });
  const amount = welcomeCredits();
  if (amount > 0) await grant(db, { workspaceId: id, amount, source: "grant", idempotencyKey: `welcome:${u.id}`, label: "Welcome credits" });
  return { id, plan: "free", name };
}

/** The workspace a user works in (their personal one for now; teams arrive in Phase 3). */
export async function workspaceFor(db: Db, userId: string) {
  const [u] = await db.select().from(userTable).where(eq(userTable.id, userId));
  if (!u) return null;
  return ensurePersonalWorkspace(db, u);
}

/** Is this user a member of this workspace, with at least this role? */
export async function memberRole(db: Db, workspaceId: string, userId: string) {
  const [m] = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)));
  return m?.role ?? null;
}
