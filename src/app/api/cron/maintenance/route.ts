import { timingSafeEqual } from "node:crypto";
import { getDb, hasDatabase } from "@/server/db";
import { handle } from "@/server/http";
import { AppError } from "@/server/errors";
import { reconcile, sweepExpiredReservations } from "@/server/ledger";
import { pruneRevisions, purgeTrash } from "@/server/projects";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return Boolean(secret) && got.length === secret!.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret!));
}

/**
 * Scheduled maintenance (run hourly with `Authorization: Bearer $CRON_SECRET`):
 * release stale holds (TR-LED-005), reconcile the ledger (TR-LED-006),
 * empty the 30-day Trash (TR-DB-003) and prune old unnamed versions (TR-DB-004).
 */
export const POST = handle(async (req: Request) => {
  if (!authorized(req)) throw new AppError("unauthorized", "Not allowed.", 401);
  if (!hasDatabase()) throw new AppError("accounts_disabled", "No database configured.", 503);
  const db = getDb();
  const released = await sweepExpiredReservations(db);
  const drift = await reconcile(db);
  const purged = await purgeTrash(db);
  const pruned = await pruneRevisions(db);
  if (drift.length) console.error("[kinora] LEDGER DRIFT", JSON.stringify(drift));
  return Response.json({ released, purged, pruned, drift }, { status: drift.length ? 500 : 200 });
});
