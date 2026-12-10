/**
 * Accounts (FR-ACC-001 to FR-ACC-003, TR-AUTH-001 to TR-AUTH-003).
 *
 * Better Auth with email magic links, plus Google and Apple when their keys are set.
 * Without an email provider (RESEND_API_KEY), development builds put the sign-in link
 * in a local "dev inbox" instead of sending mail. Production refuses to run that way.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins/magic-link";
import { getDb, schema } from "./db";
import { ensurePersonalWorkspace } from "./workspaces";

const g = globalThis as unknown as { __kinoraAuth?: ReturnType<typeof createAuth>; __kinoraDevInbox?: Map<string, { url: string; at: number }> };

/** Dev-only mailbox: the latest sign-in link per email. */
export function devInbox() {
  g.__kinoraDevInbox ??= new Map();
  return g.__kinoraDevInbox;
}

export const devInboxEnabled = () => process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY;

async function sendMagicLink({ email, url }: { email: string; url: string }) {
  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "Kinora <hello@kinora.app>",
        to: email,
        subject: "Your Kinora sign-in link",
        html: `<p>Click to sign in to Kinora. The link works once and expires in 10 minutes.</p><p><a href="${url}">Sign in to Kinora</a></p><p>If you didn't ask for this, ignore this email.</p>`,
      }),
    });
    if (!res.ok) throw new Error(`Email provider error ${res.status}`);
    return;
  }
  if (!devInboxEnabled()) throw new Error("No email provider is configured (set RESEND_API_KEY).");
  devInbox().set(email.toLowerCase(), { url, at: Date.now() });
  console.info(`[kinora] Magic link for ${email}: ${url}`);
}

function createAuth() {
  const db = getDb();
  const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } : undefined;
  const apple = process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET ? { clientId: process.env.APPLE_CLIENT_ID, clientSecret: process.env.APPLE_CLIENT_SECRET } : undefined;
  return betterAuth({
    appName: "Kinora",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, { provider: "pg", schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification } }),
    emailAndPassword: { enabled: false },
    socialProviders: { ...(google ? { google } : {}), ...(apple ? { apple } : {}) },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    user: {
      additionalFields: {
        ageConfirmedAt: { type: "date", required: false, input: false },
        uiMode: { type: "string", required: false, defaultValue: "simple", input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Every account gets a personal workspace with welcome credits (FR-ACC-003).
          after: async (u) => {
            await ensurePersonalWorkspace(db, { id: u.id, name: u.name, email: u.email });
          },
        },
      },
    },
    plugins: [magicLink({ expiresIn: 600, sendMagicLink }), nextCookies()],
  });
}

export function getAuth() {
  g.__kinoraAuth ??= createAuth();
  return g.__kinoraAuth;
}

export const socialProviders = () => ({
  google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  apple: Boolean(process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET),
});
