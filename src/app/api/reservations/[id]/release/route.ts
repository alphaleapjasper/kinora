import { handle } from "@/server/http";
import { getBalance, release } from "@/server/ledger";
import { requireUser } from "@/server/session";

/** Close the spend and return unused credits (also on failure or cancel). */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req);
  const r = await release(u.db, { workspaceId: u.workspaceId, reservationId: (await ctx.params).id });
  return Response.json({ ...r, credits: await getBalance(u.db, u.workspaceId) });
});
