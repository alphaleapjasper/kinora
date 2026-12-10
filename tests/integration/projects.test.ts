import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/server/db";
import { AppError } from "@/server/errors";
import { getProject, keepMedia, listProjects, listRevisions, purgeTrash, restoreFromTrash, restoreRevision, saveProject, trashProject } from "@/server/projects";
import { ensurePersonalWorkspace } from "@/server/workspaces";
import { sampleProject } from "../unit/fixtures";
import { testDb, testUser } from "./db";

let db: Db;
let ws: string;
let userId: string;

beforeEach(async () => {
  db = await testDb();
  const u = await testUser(db);
  userId = u.id;
  ws = (await ensurePersonalWorkspace(db, u)).id;
});

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof AppError ? e.code : String(e);
  }
};

describe("server projects", () => {
  it("creates, saves on top of the latest revision, and reports conflicts (TR-CMD-007)", async () => {
    const doc = sampleProject();
    expect(await saveProject(db, { workspaceId: ws, userId, doc, baseRevision: 0 })).toEqual({ ok: true, revision: 1 });
    expect(await saveProject(db, { workspaceId: ws, userId, doc: { ...doc, title: "Two" }, baseRevision: 1 })).toEqual({ ok: true, revision: 2 });
    const stale = await saveProject(db, { workspaceId: ws, userId, doc: { ...doc, title: "Stale" }, baseRevision: 1 });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.revision).toBe(2);
      expect(stale.doc.title).toBe("Two");
    }
    expect((await getProject(db, ws, doc.id)).title).toBe("Two");
  });

  it("keeps every workspace's projects separate (NFR-SEC-002)", async () => {
    const doc = sampleProject();
    await saveProject(db, { workspaceId: ws, userId, doc, baseRevision: 0 });
    const other = await testUser(db, "Eve");
    const ws2 = (await ensurePersonalWorkspace(db, other)).id;
    expect(await code(saveProject(db, { workspaceId: ws2, userId: other.id, doc, baseRevision: 1 }))).toBe("id_taken");
    expect(await code(getProject(db, ws2, doc.id))).toBe("not_found");
    expect(await listProjects(db, ws2)).toEqual([]);
  });

  it("rejects malformed documents", async () => {
    expect(await code(saveProject(db, { workspaceId: ws, userId, doc: { id: "x" }, baseRevision: 0 }))).toBe("invalid_doc");
  });

  it("moves projects to the Trash, restores them, and purges after 30 days (FR-ACC-010, AC-024)", async () => {
    const doc = sampleProject();
    await saveProject(db, { workspaceId: ws, userId, doc, baseRevision: 0 });
    await trashProject(db, { workspaceId: ws, userId, id: doc.id });
    expect(await listProjects(db, ws)).toHaveLength(0);
    expect(await listProjects(db, ws, { trash: true })).toHaveLength(1);
    expect(await code(saveProject(db, { workspaceId: ws, userId, doc, baseRevision: 1 }))).toBe("in_trash");
    const back = await restoreFromTrash(db, { workspaceId: ws, userId, id: doc.id });
    expect(back.deletedAt).toBeNull();
    expect(back.doc.scenes).toHaveLength(3);
    await trashProject(db, { workspaceId: ws, userId, id: doc.id });
    expect(await purgeTrash(db, new Date(Date.now() + 29 * 86_400_000))).toBe(0);
    expect(await purgeTrash(db, new Date(Date.now() + 31 * 86_400_000))).toBe(1);
  });

  it("keeps history and restores an old version as a new revision (FR-ACC-011, TR-CMD-012)", async () => {
    const doc = sampleProject();
    await saveProject(db, { workspaceId: ws, userId, doc, baseRevision: 0 });
    const withMedia = { ...doc, title: "Later", scenes: doc.scenes.map((s, i) => (i === 0 ? { ...s, keyframe: { id: "k", kind: "image" as const, url: "kf", model: "m", cost: 4, createdAt: 1 } } : s)) };
    await saveProject(db, { workspaceId: ws, userId, doc: withMedia, baseRevision: 1 });
    const revs = await listRevisions(db, ws, doc.id);
    expect(revs.map((r) => r.revision)).toEqual([2, 1]);
    const restored = await restoreRevision(db, { workspaceId: ws, userId, projectId: doc.id, revision: 1 });
    expect(restored.revision).toBe(3);
    expect(restored.doc.title).toBe(doc.title);
    expect(restored.doc.scenes[0].keyframe?.url).toBe("kf"); // paid media kept (FR-UX-004)
    expect((await listRevisions(db, ws, doc.id))[0].label).toBe("Restored version 1");
  });

  it("keepMedia only fills media the old version lacks", () => {
    const doc = sampleProject();
    const cur = { ...doc, scenes: doc.scenes.map((s) => ({ ...s, clip: { id: "c", kind: "video" as const, url: "new", model: "m", cost: 1, createdAt: 1 } })) };
    const old = { ...doc, scenes: [{ ...doc.scenes[0], clip: { id: "o", kind: "video" as const, url: "old", model: "m", cost: 1, createdAt: 0 } }] };
    const merged = keepMedia(old, cur);
    expect(merged.scenes).toHaveLength(1);
    expect(merged.scenes[0].clip?.url).toBe("old");
  });
});
