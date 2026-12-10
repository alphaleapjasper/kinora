import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";
import { hasDatabase } from "@/server/db";

const disabled = () => Response.json({ error: { code: "accounts_disabled", message: "Accounts aren't set up on this server." } }, { status: 503 });
const forward = (method: "GET" | "POST") => (req: Request) => (hasDatabase() ? toNextJsHandler(getAuth())[method](req) : Promise.resolve(disabled()));

export const GET = forward("GET");
export const POST = forward("POST");
