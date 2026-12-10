import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@/server/db";
import { creditLots } from "@/server/db/schema";
import { approveQuote, consume, createQuote, getBalance, grant, projectUsage, reconcile, release, reserve, sweepExpiredReservations, RESERVATION_TTL_MS } from "@/server/ledger";
import { ensurePersonalWorkspace } from "@/server/workspaces";
import { saveProject } from "@/server/projects";
import { AppError } from "@/server/errors";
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

const lines = (n: number) => [{ label: "keyframes", model: "Test", credits: n }];

async function spend(total: number, projectId: string | null = null) {
  const q = await createQuote(db, { workspaceId: ws, projectId, title: "Generate", lines: lines(total), userId });
  const { token } = await approveQuote(db, { workspaceId: ws, quoteId: q.id, userId });
  return reserve(db, { workspaceId: ws, quoteId: q.id, token, userId });
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof AppError ? e.code : String(e);
  }
};

describe("credit ledger", () => {
  it("gives a new workspace its welcome credits exactly once (FR-ACC-003)", async () => {
    expect(await getBalance(db, ws)).toEqual({ balance: 300, reserved: 0, available: 300 });
    await ensurePersonalWorkspace(db, { id: userId, email: "x@example.test" });
    expect((await getBalance(db, ws)).balance).toBe(300);
  });

  it("holds at approval, charges successes and returns the rest (FR-CRD-004, TR-LED-001)", async () => {
    const r = await spend(100);
    expect(await getBalance(db, ws)).toEqual({ balance: 300, reserved: 100, available: 200 });
    await consume(db, { workspaceId: ws, reservationId: r.id, amount: 30, jobKey: "scene1:image" });
    await consume(db, { workspaceId: ws, reservationId: r.id, amount: 30, jobKey: "scene2:image" });
    const done = await release(db, { workspaceId: ws, reservationId: r.id });
    expect(done).toMatchObject({ released: 40, consumed: 60, status: "settled" });
    expect(await getBalance(db, ws)).toEqual({ balance: 240, reserved: 0, available: 240 });
    expect(await reconcile(db)).toEqual([]);
  });

  it("never charges more than the approved quote (FR-CRD-003, TR-LED-003)", async () => {
    const r = await spend(50);
    const a = await consume(db, { workspaceId: ws, reservationId: r.id, amount: 40, jobKey: "a" });
    const b = await consume(db, { workspaceId: ws, reservationId: r.id, amount: 40, jobKey: "b" });
    expect(a.charged + b.charged).toBe(50);
    await release(db, { workspaceId: ws, reservationId: r.id });
    expect((await getBalance(db, ws)).balance).toBe(250);
  });

  it("does not double-charge a retried job (TR-LED-002)", async () => {
    const r = await spend(50);
    await consume(db, { workspaceId: ws, reservationId: r.id, amount: 20, jobKey: "same" });
    const again = await consume(db, { workspaceId: ws, reservationId: r.id, amount: 20, jobKey: "same" });
    expect(again.duplicate).toBe(true);
    await release(db, { workspaceId: ws, reservationId: r.id });
    expect((await getBalance(db, ws)).balance).toBe(280);
  });

  it("releases everything when every job fails (FR-GEN-006, AC-008)", async () => {
    const r = await spend(80);
    expect(await release(db, { workspaceId: ws, reservationId: r.id })).toMatchObject({ released: 80, status: "released" });
    expect(await getBalance(db, ws)).toEqual({ balance: 300, reserved: 0, available: 300 });
  });

  it("requires a human approval token, usable once, by the same user (TR-SEC-003, FR-AGT-037)", async () => {
    const q = await createQuote(db, { workspaceId: ws, projectId: null, title: "Generate", lines: lines(10), userId });
    expect(await code(reserve(db, { workspaceId: ws, quoteId: q.id, token: "forged", userId }))).toBe("approval_required");
    const { token } = await approveQuote(db, { workspaceId: ws, quoteId: q.id, userId });
    const other = await testUser(db, "Eve");
    expect(await code(reserve(db, { workspaceId: ws, quoteId: q.id, token, userId: other.id }))).toBe("approval_required");
    const r1 = await reserve(db, { workspaceId: ws, quoteId: q.id, token, userId });
    const r2 = await reserve(db, { workspaceId: ws, quoteId: q.id, token, userId });
    expect(r2.id).toBe(r1.id); // idempotent per quote
    const q2 = await createQuote(db, { workspaceId: ws, projectId: null, title: "Again", lines: lines(10), userId });
    expect(await code(reserve(db, { workspaceId: ws, quoteId: q2.id, token, userId }))).toBe("approval_required");
  });

  it("refuses a spend larger than the available balance", async () => {
    const q = await createQuote(db, { workspaceId: ws, projectId: null, title: "Big", lines: lines(301), userId });
    expect(await code(approveQuote(db, { workspaceId: ws, quoteId: q.id, userId }))).toBe("insufficient_credits");
  });

  it("enforces the project's budget cap on the server (FR-CRD-006, AC-017)", async () => {
    const doc = { ...sampleProject({ budgetCredits: 100 }) };
    await saveProject(db, { workspaceId: ws, userId, doc, baseRevision: 0 });
    const r = await spend(90, doc.id);
    await consume(db, { workspaceId: ws, reservationId: r.id, amount: 90, jobKey: "x" });
    await release(db, { workspaceId: ws, reservationId: r.id });
    expect(await projectUsage(db, ws, doc.id)).toBe(90);
    const q = await createQuote(db, { workspaceId: ws, projectId: doc.id, title: "More", lines: lines(20), userId });
    expect(await code(approveQuote(db, { workspaceId: ws, quoteId: q.id, userId }))).toBe("budget_cap");
  });

  it("spends the soonest-expiring lot first and top-ups last (FR-CRD-010)", async () => {
    await grant(db, { workspaceId: ws, amount: 100, source: "topup", idempotencyKey: "stripe:evt_1", label: "Top-up" });
    await grant(db, { workspaceId: ws, amount: 50, source: "plan", expiresAt: new Date(Date.now() + 86_400_000), idempotencyKey: "plan:1", label: "Monthly credits" });
    const r = await spend(70);
    await consume(db, { workspaceId: ws, reservationId: r.id, amount: 70, jobKey: "j" });
    const lots = await db.select().from(creditLots).where(eq(creditLots.workspaceId, ws));
    const bySource = Object.fromEntries(lots.map((l) => [l.source, l.remaining]));
    expect(bySource.plan).toBe(0); // expiring lot used first
    expect(bySource.grant).toBe(280); // then the welcome grant (no expiry, older)
    expect(bySource.topup).toBe(100); // top-up untouched
    await release(db, { workspaceId: ws, reservationId: r.id });
    expect(await reconcile(db)).toEqual([]);
  });

  it("treats a repeated grant event as a no-op (TR-LED-009)", async () => {
    expect((await grant(db, { workspaceId: ws, amount: 500, source: "topup", idempotencyKey: "stripe:evt_9", label: "Top-up" })).applied).toBe(true);
    expect((await grant(db, { workspaceId: ws, amount: 500, source: "topup", idempotencyKey: "stripe:evt_9", label: "Top-up" })).applied).toBe(false);
    expect((await getBalance(db, ws)).balance).toBe(800);
  });

  it("releases reservations left open too long (TR-LED-005)", async () => {
    await spend(40);
    expect(await sweepExpiredReservations(db, new Date(Date.now() + RESERVATION_TTL_MS + 1000))).toBe(1);
    expect(await getBalance(db, ws)).toEqual({ balance: 300, reserved: 0, available: 300 });
  });
});
