import { devInbox, devInboxEnabled } from "@/server/auth";

/** Development only: the latest sign-in link sent to an email address (no email provider configured). */
export async function GET(req: Request) {
  if (!devInboxEnabled()) return new Response("Not found", { status: 404 });
  const email = new URL(req.url).searchParams.get("email")?.toLowerCase() ?? "";
  const m = devInbox().get(email);
  return Response.json(m ? { url: m.url, at: m.at } : { url: null });
}
