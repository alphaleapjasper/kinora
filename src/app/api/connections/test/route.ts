import { z } from "zod";
import { body, handle } from "@/server/http";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { credentialRef, recordCheck, resolveCredential } from "@/server/providers/connections";
import { testConnection } from "@/server/providers/registry";

const schema = z.object({ credential: credentialRef });

/**
 * Check a key with the provider's cheapest call (no generation is spent) and report
 * the account balance and live model list when the provider offers them.
 */
export const POST = handle(async (req: Request) => {
  rateLimit(clientKey(req, "conn-test"), 30, 60_000);
  const b = await body(req, schema, 16_000);
  const cred = await resolveCredential(req, b.credential);
  const result = await testConnection(cred);
  if (cred.connectionId && cred.db && cred.workspaceId) await recordCheck(cred.db, cred.workspaceId, cred.connectionId, result.ok, result.message);
  return Response.json(result);
});
