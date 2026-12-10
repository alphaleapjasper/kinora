import { handle } from "@/server/http";
import { activeLots, getBalance, listLedger, openReservations } from "@/server/ledger";
import { requireUser } from "@/server/session";

export const GET = handle(async (req: Request) => {
  const u = await requireUser(req);
  const [credits, ledger, held, lots] = await Promise.all([getBalance(u.db, u.workspaceId), listLedger(u.db, u.workspaceId, 50), openReservations(u.db, u.workspaceId), activeLots(u.db, u.workspaceId)]);
  return Response.json({ credits, ledger, held, lots });
});
