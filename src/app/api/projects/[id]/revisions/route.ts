import { handle } from "@/server/http";
import { listRevisions } from "@/server/projects";
import { requireUser } from "@/server/session";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req);
  return Response.json({ revisions: await listRevisions(u.db, u.workspaceId, (await ctx.params).id) });
});
