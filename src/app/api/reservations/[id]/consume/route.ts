import { z } from "zod";
import { body, handle } from "@/server/http";
import { consume, getBalance } from "@/server/ledger";
import { requireUser } from "@/server/session";

/** Charge one successful job against a reservation; clamped to what was approved. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(req);
  const b = await body(req, z.object({ amount: z.number().int().min(0), jobKey: z.string().min(1).max(120), label: z.string().max(120).optional() }));
  const r = await consume(u.db, { workspaceId: u.workspaceId, reservationId: (await ctx.params).id, ...b });
  return Response.json({ ...r, credits: await getBalance(u.db, u.workspaceId) });
});
