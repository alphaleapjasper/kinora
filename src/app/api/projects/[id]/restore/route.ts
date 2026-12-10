import { handle } from "@/server/http";
import { restoreFromTrash } from "@/server/projects";
import { requireUser } from "@/server/session";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req);
  const p = await restoreFromTrash(u.db, { workspaceId: u.workspaceId, userId: u.userId, id: (await ctx.params).id });
  return Response.json({ id: p.id, revision: p.revision, doc: p.doc });
});
