import { getAuth } from "./auth";
import { getDb, hasDatabase, type Db } from "./db";
import { AppError } from "./errors";
import { workspaceFor } from "./workspaces";

export interface RequestUser {
  db: Db;
  userId: string;
  email: string;
  name: string;
  ageConfirmed: boolean;
  workspaceId: string;
  plan: string;
}

/** Resolve the signed-in user and their workspace, or throw 401/403/503. */
export async function requireUser(req: Request, opts: { adult?: boolean } = { adult: true }): Promise<RequestUser> {
  if (!hasDatabase()) throw new AppError("accounts_disabled", "Accounts aren't set up on this server, so your work stays in this browser.", 503);
  const s = await getAuth().api.getSession({ headers: req.headers });
  if (!s) throw new AppError("unauthenticated", "Please sign in.", 401);
  const db = getDb();
  const ws = await workspaceFor(db, s.user.id);
  if (!ws) throw new AppError("unauthenticated", "Please sign in again.", 401);
  const ageConfirmed = Boolean((s.user as { ageConfirmedAt?: Date | null }).ageConfirmedAt);
  if (opts.adult !== false && !ageConfirmed) throw new AppError("age_unconfirmed", "Please confirm you are 18 or older to continue.", 403);
  return { db, userId: s.user.id, email: s.user.email, name: s.user.name, ageConfirmed, workspaceId: ws.id, plan: ws.plan };
}
