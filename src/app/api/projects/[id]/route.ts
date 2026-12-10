import { z } from "zod";
import { handle, body } from "@/server/http";
import { getProject, saveProject, trashProject } from "@/server/projects";
import { requireUser } from "@/server/session";
import { AppError } from "@/server/errors";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const u = await requireUser(req);
  const p = await getProject(u.db, u.workspaceId, (await ctx.params).id);
  return Response.json({ id: p.id, revision: p.revision, doc: p.doc, deletedAt: p.deletedAt });
});

const saveSchema = z.object({ doc: z.record(z.string(), z.unknown()), baseRevision: z.number().int().min(0), label: z.string().max(80).optional(), actor: z.enum(["user", "director"]).optional() });

/** Save on top of baseRevision. 409 with the server copy when someone saved first (TR-CMD-007). */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  const b = await body(req, saveSchema);
  if (b.doc.id !== id) throw new AppError("id_mismatch", "Document ID doesn't match the URL.", 400);
  const r = await saveProject(u.db, { workspaceId: u.workspaceId, userId: u.userId, doc: b.doc, baseRevision: b.baseRevision, label: b.label, actor: b.actor });
  if (!r.ok) return Response.json({ error: { code: "conflict", message: "This project was changed somewhere else." }, revision: r.revision, doc: r.doc }, { status: 409 });
  return Response.json({ revision: r.revision });
});

/** Move to the Trash (recoverable for 30 days). */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const u = await requireUser(req);
  await trashProject(u.db, { workspaceId: u.workspaceId, userId: u.userId, id: (await ctx.params).id });
  return Response.json({ ok: true });
});
