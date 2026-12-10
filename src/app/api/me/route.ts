import { handle } from "@/server/http";
import { requireUser } from "@/server/session";
import { getBalance } from "@/server/ledger";

export const GET = handle(async (req: Request) => {
  const u = await requireUser(req, { adult: false });
  return Response.json({
    user: { id: u.userId, email: u.email, name: u.name, ageConfirmed: u.ageConfirmed },
    workspace: { id: u.workspaceId, plan: u.plan },
    credits: await getBalance(u.db, u.workspaceId),
  });
});
