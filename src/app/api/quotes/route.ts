import { z } from "zod";
import { body, handle } from "@/server/http";
import { createQuote } from "@/server/ledger";
import { getProject } from "@/server/projects";
import { requireUser } from "@/server/session";
import { AppError } from "@/server/errors";
import { priceRequest, type ByokRoutes } from "@/lib/plan";
import type { ByokPricing, GenKind } from "@/lib/cost";
import type { Db } from "@/server/db";
import { connectionSupports } from "@/server/providers/connections";

const kinds = z.array(z.enum(["image", "video", "voice", "music"])).min(1);
const route = z.object({ connectionId: z.string().min(1).max(64), providerId: z.string().max(40), model: z.string().min(1).max(200) });
const byok = z.partialRecord(z.enum(["image", "video", "voice", "music"]), route).optional();
const schema = z.object({
  projectId: z.string(),
  revision: z.number().int().min(1),
  request: z.discriminatedUnion("type", [
    z.object({ type: z.literal("generate"), kinds, sceneIds: z.array(z.string()).optional(), tier: z.enum(["draft", "balanced", "cinematic"]).optional(), byok }),
    z.object({ type: z.literal("workflow"), kinds, byok }),
    z.object({ type: z.literal("export"), resolution: z.enum(["720p", "1080p", "4k"]), preset: z.string().max(40) }),
  ]),
});

/**
 * Credits are waived for a kind only when it runs on a connection saved in this
 * workspace that can make that kind. Keys kept only in a browser can't be checked.
 */
async function verifyByok(db: Db, workspaceId: string, routes: ByokRoutes | undefined): Promise<ByokPricing> {
  const out: ByokPricing = {};
  for (const [kind, r] of Object.entries(routes ?? {}) as [GenKind, NonNullable<ByokRoutes[GenKind]>][]) {
    if (r.connectionId.startsWith("local_")) throw new AppError("byok_local", "Save your provider key to your account (Settings → Models) to use it while signed in.", 422);
    const conn = await connectionSupports(db, workspaceId, r.connectionId, kind);
    if (!conn) throw new AppError("byok_invalid", `That ${kind} connection is gone or can't make ${kind}. Check Settings → Models.`, 422);
    out[kind] = { model: r.model, billedTo: conn.label };
  }
  return out;
}

/** Price a spend from the server's copy of the project; the browser's numbers are never trusted. */
export const POST = handle(async (req: Request) => {
  const u = await requireUser(req);
  const b = await body(req, schema);
  const p = await getProject(u.db, u.workspaceId, b.projectId);
  if (p.revision !== b.revision) throw new AppError("stale_project", "The project hasn't finished saving. Try again in a moment.", 409, true);
  const own = b.request.type === "export" ? {} : await verifyByok(u.db, u.workspaceId, b.request.byok);
  const price = priceRequest(p.doc, b.request, own);
  const quote = await createQuote(u.db, { workspaceId: u.workspaceId, projectId: p.id, title: price.title, lines: price.lines, userId: u.userId });
  return Response.json({ quote });
});
