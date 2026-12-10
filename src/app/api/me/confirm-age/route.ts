import { eq } from "drizzle-orm";
import { z } from "zod";
import { auditLog, user } from "@/server/db/schema";
import { body, handle } from "@/server/http";
import { requireUser } from "@/server/session";

/** Record that the user confirmed they are 18 or older (FR-ACC-002, TR-AUTH-002). */
export const POST = handle(async (req: Request) => {
  await body(req, z.object({ confirm: z.literal(true) }));
  const u = await requireUser(req, { adult: false });
  if (!u.ageConfirmed) {
    await u.db.update(user).set({ ageConfirmedAt: new Date() }).where(eq(user.id, u.userId));
    await u.db.insert(auditLog).values({ workspaceId: u.workspaceId, actorKind: "user", actorId: u.userId, action: "user.confirm_age" });
  }
  return Response.json({ ok: true });
});
