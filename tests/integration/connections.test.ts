import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@/server/db";
import { auditLog, providerConnections } from "@/server/db/schema";
import { connectionSupports, createConnection, deleteConnection, listConnections, loadCredential, MAX_CONNECTIONS, recordCheck } from "@/server/providers/connections";
import { ensurePersonalWorkspace } from "@/server/workspaces";
import { AppError } from "@/server/errors";
import { testDb, testUser } from "./db";

let db: Db;
let ws: string;
let otherWs: string;
let userId: string;
const prevKey = process.env.KINORA_SECRETS_KEY;

beforeAll(() => {
  process.env.KINORA_SECRETS_KEY = Buffer.alloc(32, 3).toString("base64");
});
afterAll(() => {
  process.env.KINORA_SECRETS_KEY = prevKey;
});

beforeEach(async () => {
  db = await testDb();
  const u = await testUser(db);
  userId = u.id;
  ws = (await ensurePersonalWorkspace(db, u)).id;
  const v = await testUser(db, "Other");
  otherWs = (await ensurePersonalWorkspace(db, v)).id;
});

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof AppError ? e.code : String(e);
  }
};

describe("provider connections (TR-BYO-002)", () => {
  it("seals the key, lists only a hint, and opens it for its own workspace", async () => {
    const c = await createConnection(db, { workspaceId: ws, userId, providerId: "fal", key: "fal-secret-key-9876" });
    expect(c).toMatchObject({ providerId: "fal", label: "fal", keyHint: "9876", status: "ok" });
    expect(JSON.stringify(await listConnections(db, ws))).not.toContain("fal-secret-key");
    const [row] = await db.select().from(providerConnections).where(eq(providerConnections.id, c.id));
    expect(row.secretSealed).not.toContain("fal-secret-key");
    expect((await loadCredential(db, ws, c.id)).key).toBe("fal-secret-key-9876");
  });

  it("keeps connections private to their workspace", async () => {
    const c = await createConnection(db, { workspaceId: ws, userId, providerId: "runway", key: "key_abcdefgh" });
    expect(await listConnections(db, otherWs)).toEqual([]);
    expect(await code(loadCredential(db, otherWs, c.id))).toBe("connection_missing");
    expect(await code(deleteConnection(db, { workspaceId: otherWs, userId, id: c.id }))).toBe("not_found");
    expect(await connectionSupports(db, otherWs, c.id, "video")).toBeNull();
  });

  it("only waives credits for what the provider can make (TR-BYO-003)", async () => {
    const c = await createConnection(db, { workspaceId: ws, userId, providerId: "elevenlabs", key: "sk_eleven_12345678", label: "My ElevenLabs" });
    expect(await connectionSupports(db, ws, c.id, "voice")).toEqual({ providerId: "elevenlabs", label: "My ElevenLabs" });
    expect(await connectionSupports(db, ws, c.id, "video")).toBeNull();
    expect(await connectionSupports(db, ws, "conn_nope", "voice")).toBeNull();
  });

  it("refuses unknown or planned providers and caps the number of connections", async () => {
    expect(await code(createConnection(db, { workspaceId: ws, userId, providerId: "kling", key: "k" }))).toBe("unknown_provider");
    expect(await code(createConnection(db, { workspaceId: ws, userId, providerId: "nope", key: "k" }))).toBe("unknown_provider");
    for (let i = 0; i < MAX_CONNECTIONS; i++) await createConnection(db, { workspaceId: ws, userId, providerId: "openai", key: `sk-${i}-padding` });
    expect(await code(createConnection(db, { workspaceId: ws, userId, providerId: "openai", key: "sk-one-more" }))).toBe("too_many_connections");
  });

  it("records checks, deletes the sealed key on disconnect, and audits both", async () => {
    const c = await createConnection(db, { workspaceId: ws, userId, providerId: "luma", key: "luma-1234567890" });
    await recordCheck(db, ws, c.id, false, "Luma rejected your key.");
    expect((await listConnections(db, ws))[0]).toMatchObject({ status: "failed", lastError: "Luma rejected your key." });
    await deleteConnection(db, { workspaceId: ws, userId, id: c.id });
    expect(await db.select().from(providerConnections)).toEqual([]);
    const actions = (await db.select().from(auditLog).where(eq(auditLog.workspaceId, ws))).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["provider.connect", "provider.disconnect"]));
  });

  it("explains when the server's secrets key changed", async () => {
    const c = await createConnection(db, { workspaceId: ws, userId, providerId: "fal", key: "fal-secret-key-9876" });
    process.env.KINORA_SECRETS_KEY = Buffer.alloc(32, 4).toString("base64");
    expect(await code(loadCredential(db, ws, c.id))).toBe("connection_unreadable");
    process.env.KINORA_SECRETS_KEY = Buffer.alloc(32, 3).toString("base64");
  });

  it("only keeps a base URL for the custom provider", async () => {
    const a = await createConnection(db, { workspaceId: ws, userId, providerId: "openai", key: "sk-abcdefgh", baseUrl: "https://evil.example/v1" });
    const b = await createConnection(db, { workspaceId: ws, userId, providerId: "custom", key: "", baseUrl: "https://api.together.xyz/v1" });
    expect(a.baseUrl).toBeNull();
    expect(b.baseUrl).toBe("https://api.together.xyz/v1");
  });
});
