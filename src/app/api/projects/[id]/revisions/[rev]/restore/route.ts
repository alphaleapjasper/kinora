import { handle } from "@/server/http";
import { restoreRevision } from "@/server/projects";
import { requireUser } from "@/server/session";
import { AppError } from "@/server/errors";

/** Restore an old version as a new revision (TR-CMD-012). */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string; rev: string }> }) => {
  const u = await requireUser(req);
  const { id, rev } = await ctx.params;
  const revision = Number(rev);
  if (!Number.isInteger(revision) || revision < 1) throw new AppError("invalid_request", "Bad version number.");
  return Response.json(await restoreRevision(u.db, { workspaceId: u.workspaceId, userId: u.userId, projectId: id, revision }));
});
