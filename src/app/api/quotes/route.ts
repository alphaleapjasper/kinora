import { z } from "zod";
import { body, handle } from "@/server/http";
import { createQuote } from "@/server/ledger";
import { getProject } from "@/server/projects";
import { requireUser } from "@/server/session";
import { AppError } from "@/server/errors";
import { priceRequest } from "@/lib/plan";

const kinds = z.array(z.enum(["image", "video", "voice", "music"])).min(1);
const schema = z.object({
  projectId: z.string(),
  revision: z.number().int().min(1),
  request: z.discriminatedUnion("type", [
    z.object({ type: z.literal("generate"), kinds, sceneIds: z.array(z.string()).optional(), tier: z.enum(["draft", "balanced", "cinematic"]).optional() }),
    z.object({ type: z.literal("workflow"), kinds }),
    z.object({ type: z.literal("export"), resolution: z.enum(["720p", "1080p", "4k"]), preset: z.string().max(40) }),
  ]),
});

/** Price a spend from the server's copy of the project; the browser's numbers are never trusted. */
export const POST = handle(async (req: Request) => {
  const u = await requireUser(req);
  const b = await body(req, schema);
  const p = await getProject(u.db, u.workspaceId, b.projectId);
  if (p.revision !== b.revision) throw new AppError("stale_project", "The project hasn't finished saving. Try again in a moment.", 409, true);
  const price = priceRequest(p.doc, b.request);
  const quote = await createQuote(u.db, { workspaceId: u.workspaceId, projectId: p.id, title: price.title, lines: price.lines, userId: u.userId });
  return Response.json({ quote });
});
