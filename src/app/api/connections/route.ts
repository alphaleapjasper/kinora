import { connection } from "next/server";
import { z } from "zod";
import { getProvider } from "@/lib/providers/catalog";
import { body, handle } from "@/server/http";
import { requireUser } from "@/server/session";
import { AppError } from "@/server/errors";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { createConnection, listConnections } from "@/server/providers/connections";
import { checkBaseUrl } from "@/server/providers/net";
import { testConnection } from "@/server/providers/registry";
import { canStoreSecrets } from "@/server/providers/secrets";

/** The workspace's saved provider connections. Keys are never returned, only their last four characters. */
export const GET = handle(async (req: Request) => {
  await connection();
  const u = await requireUser(req);
  return Response.json({ connections: await listConnections(u.db, u.workspaceId), canStore: canStoreSecrets() });
});

const createSchema = z.object({
  providerId: z.string().min(1).max(40),
  key: z.string().max(4096),
  baseUrl: z.string().max(500).optional(),
  label: z.string().max(60).optional(),
  via: z.enum(["api_key", "oauth"]).optional(),
});

/** Save a connection. The key is tested first, so a typo never gets saved. */
export const POST = handle(async (req: Request) => {
  const u = await requireUser(req);
  rateLimit(clientKey(req, `conn:${u.userId}`), 20, 60_000);
  const b = await body(req, createSchema, 16_000);
  const def = getProvider(b.providerId);
  if (!def || def.status !== "available") throw new AppError("unknown_provider", "That provider isn't supported yet.");
  const key = b.key.trim();
  if (!key && !def.baseUrlEditable) throw new AppError("missing_key", `Paste your ${def.name} ${def.keyLabel.toLowerCase()}.`);
  const baseUrl = def.baseUrlEditable ? await checkBaseUrl(b.baseUrl ?? "") : undefined;
  const test = await testConnection({ providerId: b.providerId, key, baseUrl });
  if (!test.ok) throw new AppError("connection_test_failed", test.message, 422);
  const saved = await createConnection(u.db, { workspaceId: u.workspaceId, userId: u.userId, providerId: b.providerId, key, baseUrl, label: b.label, via: b.via });
  return Response.json({ connection: saved, test }, { status: 201 });
});
