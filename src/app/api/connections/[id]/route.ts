import { handle } from "@/server/http";
import { requireUser } from "@/server/session";
import { deleteConnection } from "@/server/providers/connections";

type Ctx = { params: Promise<{ id: string }> };

/** Disconnect: the sealed key is deleted. Revoke the key at the provider too if it may have leaked. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const u = await requireUser(req);
  await deleteConnection(u.db, { workspaceId: u.workspaceId, userId: u.userId, id: (await ctx.params).id });
  return new Response(null, { status: 204 });
});
