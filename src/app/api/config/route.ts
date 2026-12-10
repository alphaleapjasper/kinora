import { connection } from "next/server";
import { devInboxEnabled, socialProviders } from "@/server/auth";
import { hasDatabase } from "@/server/db";

/** Which features this server has turned on, so the UI can adapt (guest mode without a database). */
export async function GET() {
  await connection();
  const accounts = hasDatabase();
  return Response.json({
    accounts,
    devInbox: accounts && devInboxEnabled(),
    providers: accounts ? socialProviders() : { google: false, apple: false },
    liveGeneration: Boolean(process.env.FAL_KEY),
  });
}
