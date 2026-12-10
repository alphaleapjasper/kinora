import { handle } from "@/server/http";
import { approveQuote } from "@/server/ledger";
import { requireUser } from "@/server/session";

/**
 * A person clicked Approve. Returns a single-use approval token for this quote.
 * The Director has no tool that reaches this endpoint (FR-AGT-037).
 */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req);
  const { token } = await approveQuote(u.db, { workspaceId: u.workspaceId, quoteId: (await ctx.params).id, userId: u.userId });
  return Response.json({ token });
});
