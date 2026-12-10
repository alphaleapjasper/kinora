import { z } from "zod";
import { body, handle } from "@/server/http";
import { reserve } from "@/server/ledger";
import { requireUser } from "@/server/session";

/** Hold the approved credits. Requires the approval token (TR-SEC-003). */
export const POST = handle(async (req: Request) => {
  const u = await requireUser(req);
  const b = await body(req, z.object({ quoteId: z.string(), token: z.string().min(20) }));
  const r = await reserve(u.db, { workspaceId: u.workspaceId, quoteId: b.quoteId, token: b.token, userId: u.userId });
  return Response.json({ reservation: r });
});
