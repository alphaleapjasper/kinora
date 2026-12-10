import { handle } from "@/server/http";
import { listProjects } from "@/server/projects";
import { requireUser } from "@/server/session";

/** Project summaries (or the Trash with ?trash=1). */
export const GET = handle(async (req: Request) => {
  const u = await requireUser(req);
  const trash = new URL(req.url).searchParams.get("trash") === "1";
  return Response.json({ projects: await listProjects(u.db, u.workspaceId, { trash }) });
});
