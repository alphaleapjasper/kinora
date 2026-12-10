/**
 * Credit ledger (TECHNICAL_DESIGN.md §11.2).
 *
 *   quote → human approval (single-use token) → reserve → consume per success → release the rest
 *
 * Every row has a unique idempotency key, so retries never double-charge. Consumption
 * can never exceed the reservation, so a user is never charged above the approved quote.
 */
import { and, asc, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { CostLine } from "@/lib/cost";
import type { Db } from "./db";
import { approvalTokens, creditAccounts, creditLedger, creditLots, projects, quotes, reservations } from "./db/schema";
import { AppError } from "./errors";
import { newId, newSecret, sha256 } from "./ids";

export const QUOTE_TTL_MS = 15 * 60_000;
export const TOKEN_TTL_MS = 15 * 60_000;
export const RESERVATION_TTL_MS = 6 * 60 * 60_000;

type Source = "plan" | "topup" | "grant" | "promo";

async function ensureAccount(db: Db, workspaceId: string) {
  await db.insert(creditAccounts).values({ workspaceId }).onConflictDoNothing();
}

/** Add credits as a lot. Idempotent on `idempotencyKey` (e.g. a Stripe event ID). */
export async function grant(
  db: Db,
  i: { workspaceId: string; amount: number; source: Source; idempotencyKey: string; label: string; expiresAt?: Date | null; actorUserId?: string; reason?: string },
): Promise<{ applied: boolean }> {
  if (!Number.isInteger(i.amount) || i.amount <= 0) throw new AppError("invalid_amount", "Grant amount must be a positive whole number.");
  return db.transaction(async (tx) => {
    await ensureAccount(tx, i.workspaceId);
    const lotId = newId("lot");
    const kind = i.source === "topup" ? "purchase" : i.source === "plan" ? "grant" : i.reason ? "adjust" : "grant";
    const inserted = await tx
      .insert(creditLedger)
      .values({ workspaceId: i.workspaceId, kind, amount: i.amount, lotId, idempotencyKey: i.idempotencyKey, label: i.label, actorUserId: i.actorUserId, reason: i.reason })
      .onConflictDoNothing()
      .returning({ id: creditLedger.id });
    if (!inserted.length) return { applied: false };
    await tx.insert(creditLots).values({ id: lotId, workspaceId: i.workspaceId, source: i.source, amount: i.amount, remaining: i.amount, expiresAt: i.expiresAt ?? null });
    await tx
      .update(creditAccounts)
      .set({ balance: sql`${creditAccounts.balance} + ${i.amount}` })
      .where(eq(creditAccounts.workspaceId, i.workspaceId));
    return { applied: true };
  });
}

export async function getBalance(db: Db, workspaceId: string) {
  const [row] = await db.select().from(creditAccounts).where(eq(creditAccounts.workspaceId, workspaceId));
  const balance = row?.balance ?? 0;
  const reserved = row?.reserved ?? 0;
  return { balance, reserved, available: balance - reserved };
}

/** Credits consumed by a project plus what is still reserved for it (for budget caps). */
export async function projectUsage(db: Db, workspaceId: string, projectId: string): Promise<number> {
  const [consumed] = await db
    .select({ v: sql<number>`coalesce(-sum(${creditLedger.amount}), 0)::int` })
    .from(creditLedger)
    .where(and(eq(creditLedger.workspaceId, workspaceId), eq(creditLedger.projectId, projectId), eq(creditLedger.kind, "consume")));
  const [open] = await db
    .select({ v: sql<number>`coalesce(sum(${reservations.amount} - ${reservations.consumed}), 0)::int` })
    .from(reservations)
    .where(and(eq(reservations.workspaceId, workspaceId), eq(reservations.projectId, projectId), eq(reservations.status, "open")));
  return Number(consumed?.v ?? 0) + Number(open?.v ?? 0);
}

async function budgetCap(db: Db, workspaceId: string, projectId: string | null): Promise<number | null> {
  if (!projectId) return null;
  const [p] = await db.select({ doc: projects.doc }).from(projects).where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)));
  const cap = p?.doc?.settings?.budgetCredits;
  return typeof cap === "number" && cap > 0 ? cap : null;
}

/** Balance and budget-cap checks shared by approval and reservation (FR-CRD-006, TR-LED-007). */
async function assertCanSpend(db: Db, workspaceId: string, projectId: string | null, total: number) {
  const { available } = await getBalance(db, workspaceId);
  if (total > available) throw new AppError("insufficient_credits", `Not enough credits: this needs ${total} and ${available} are available. Top up from the credits menu.`, 402);
  const cap = await budgetCap(db, workspaceId, projectId);
  if (cap !== null && projectId) {
    const used = await projectUsage(db, workspaceId, projectId);
    if (used + total > cap)
      throw new AppError("budget_cap", `Over this project's budget cap: it would need ${total} more credits, ${used} of ${cap} are already used. Raise the cap in the Story Bible under Safety & spending.`, 402);
  }
}

export async function createQuote(db: Db, i: { workspaceId: string; projectId: string | null; title: string; lines: CostLine[]; userId: string; now?: Date }) {
  const total = i.lines.reduce((a, l) => a + l.credits, 0);
  const now = i.now ?? new Date();
  const [q] = await db
    .insert(quotes)
    .values({ id: newId("qt"), workspaceId: i.workspaceId, projectId: i.projectId, title: i.title, lines: i.lines, total, createdBy: i.userId, expiresAt: new Date(now.getTime() + QUOTE_TTL_MS) })
    .returning();
  return q;
}

async function loadQuote(db: Db, workspaceId: string, quoteId: string, now: Date) {
  const [q] = await db.select().from(quotes).where(and(eq(quotes.id, quoteId), eq(quotes.workspaceId, workspaceId)));
  if (!q) throw new AppError("quote_not_found", "That price quote doesn't exist.", 404);
  if (q.expiresAt.getTime() < now.getTime()) throw new AppError("quote_expired", "That price quote expired. Ask for a fresh one.", 409);
  return q;
}

/**
 * A person approved the quote in the UI. Returns a single-use token, bound to the quote
 * and user, that the reservation step must present (TR-SEC-003). Only the hash is stored.
 */
export async function approveQuote(db: Db, i: { workspaceId: string; quoteId: string; userId: string; now?: Date }) {
  const now = i.now ?? new Date();
  const q = await loadQuote(db, i.workspaceId, i.quoteId, now);
  await assertCanSpend(db, i.workspaceId, q.projectId, q.total);
  const token = newSecret();
  await db.insert(approvalTokens).values({ tokenHash: sha256(token), quoteId: q.id, userId: i.userId, expiresAt: new Date(now.getTime() + TOKEN_TTL_MS) });
  return { token, quote: q };
}

/** Hold the quoted credits. Needs the approval token; idempotent per quote. */
export async function reserve(db: Db, i: { workspaceId: string; quoteId: string; token: string; userId: string; now?: Date }) {
  const now = i.now ?? new Date();
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(reservations).where(eq(reservations.quoteId, i.quoteId));
    if (existing) {
      if (existing.workspaceId !== i.workspaceId) throw new AppError("forbidden", "Not your reservation.", 403);
      return existing;
    }
    const q = await loadQuote(tx, i.workspaceId, i.quoteId, now);
    const [tok] = await tx.select().from(approvalTokens).where(eq(approvalTokens.tokenHash, sha256(i.token))).for("update");
    if (!tok || tok.quoteId !== q.id || tok.userId !== i.userId) throw new AppError("approval_required", "This spend needs your approval first.", 403);
    if (tok.usedAt) throw new AppError("approval_used", "That approval was already used.", 409);
    if (tok.expiresAt.getTime() < now.getTime()) throw new AppError("approval_expired", "That approval expired. Approve again.", 409);
    await tx.update(approvalTokens).set({ usedAt: now }).where(eq(approvalTokens.tokenHash, tok.tokenHash));
    await ensureAccount(tx, i.workspaceId);
    await tx.select().from(creditAccounts).where(eq(creditAccounts.workspaceId, i.workspaceId)).for("update");
    await assertCanSpend(tx, i.workspaceId, q.projectId, q.total);
    const [r] = await tx
      .insert(reservations)
      .values({ id: newId("rsv"), workspaceId: i.workspaceId, quoteId: q.id, projectId: q.projectId, amount: q.total, expiresAt: new Date(now.getTime() + RESERVATION_TTL_MS) })
      .returning();
    await tx.insert(creditLedger).values({ workspaceId: i.workspaceId, kind: "reserve", amount: 0, reservedDelta: q.total, reservationId: r.id, projectId: q.projectId, idempotencyKey: `reserve:${q.id}`, label: q.title, actorUserId: i.userId });
    await tx
      .update(creditAccounts)
      .set({ reserved: sql`${creditAccounts.reserved} + ${q.total}` })
      .where(eq(creditAccounts.workspaceId, i.workspaceId));
    return r;
  });
}

/**
 * Charge for one successful job. `jobKey` makes it idempotent (e.g. a scene + kind + attempt).
 * The charge is clamped to what remains of the reservation.
 */
export async function consume(db: Db, i: { workspaceId: string; reservationId: string; amount: number; jobKey: string; label?: string }) {
  if (!Number.isInteger(i.amount) || i.amount < 0) throw new AppError("invalid_amount", "Charge must be a whole number of credits.");
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(reservations).where(and(eq(reservations.id, i.reservationId), eq(reservations.workspaceId, i.workspaceId))).for("update");
    if (!r) throw new AppError("reservation_not_found", "That spend isn't open.", 404);
    const key = `consume:${r.id}:${i.jobKey}`;
    const [dup] = await tx.select({ amount: creditLedger.amount }).from(creditLedger).where(eq(creditLedger.idempotencyKey, key));
    if (dup) return { charged: -dup.amount, duplicate: true };
    if (r.status !== "open") throw new AppError("reservation_closed", "That spend is already closed.", 409);
    const charge = Math.min(i.amount, r.amount - r.consumed);
    if (charge === 0) return { charged: 0, duplicate: false };
    // Draw from lots: plan and grant lots by earliest expiry first, never-expiring top-ups last (FR-CRD-010).
    const lots = await tx
      .select()
      .from(creditLots)
      .where(and(eq(creditLots.workspaceId, i.workspaceId), gt(creditLots.remaining, 0)))
      .orderBy(sql`${creditLots.expiresAt} asc nulls last`, asc(creditLots.createdAt))
      .for("update");
    let left = charge;
    const used: { lotId: string; amount: number }[] = [];
    for (const lot of lots) {
      if (left === 0) break;
      const take = Math.min(lot.remaining, left);
      await tx.update(creditLots).set({ remaining: lot.remaining - take }).where(eq(creditLots.id, lot.id));
      used.push({ lotId: lot.id, amount: take });
      left -= take;
    }
    if (left > 0) throw new AppError("ledger_inconsistent", "Credit lots don't cover the reservation.", 500);
    await tx.insert(creditLedger).values({ workspaceId: i.workspaceId, kind: "consume", amount: -charge, reservedDelta: -charge, reservationId: r.id, projectId: r.projectId, idempotencyKey: key, label: i.label, meta: { lots: used } });
    await tx.update(reservations).set({ consumed: r.consumed + charge }).where(eq(reservations.id, r.id));
    await tx
      .update(creditAccounts)
      .set({ balance: sql`${creditAccounts.balance} - ${charge}`, reserved: sql`${creditAccounts.reserved} - ${charge}` })
      .where(eq(creditAccounts.workspaceId, i.workspaceId));
    return { charged: charge, duplicate: false };
  });
}

/** Close a reservation and return what wasn't used (success, failure or cancel). Idempotent. */
export async function release(db: Db, i: { workspaceId: string; reservationId: string; status?: "settled" | "released" | "expired" }) {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(reservations).where(and(eq(reservations.id, i.reservationId), eq(reservations.workspaceId, i.workspaceId))).for("update");
    if (!r) throw new AppError("reservation_not_found", "That spend isn't open.", 404);
    if (r.status !== "open") return { released: 0, consumed: r.consumed, status: r.status };
    const remainder = r.amount - r.consumed;
    const status = i.status ?? (r.consumed > 0 ? "settled" : "released");
    await tx.insert(creditLedger).values({ workspaceId: r.workspaceId, kind: "release", amount: 0, reservedDelta: -remainder, reservationId: r.id, projectId: r.projectId, idempotencyKey: `release:${r.id}` }).onConflictDoNothing();
    await tx.update(reservations).set({ status }).where(eq(reservations.id, r.id));
    if (remainder > 0)
      await tx
        .update(creditAccounts)
        .set({ reserved: sql`${creditAccounts.reserved} - ${remainder}` })
        .where(eq(creditAccounts.workspaceId, r.workspaceId));
    return { released: remainder, consumed: r.consumed, status };
  });
}

/** Release reservations left open past their expiry (crash safety, TR-LED-005). */
export async function sweepExpiredReservations(db: Db, now = new Date()) {
  const stale = await db
    .select({ id: reservations.id, workspaceId: reservations.workspaceId })
    .from(reservations)
    .where(and(eq(reservations.status, "open"), lt(reservations.expiresAt, now)));
  for (const r of stale) await release(db, { workspaceId: r.workspaceId, reservationId: r.id, status: "expired" });
  return stale.length;
}

/** Hourly check: account totals must equal the ledger (TR-LED-006). Returns any drift found. */
export async function reconcile(db: Db) {
  const rows = await db.execute(sql`
    select a.workspace_id as "workspaceId", a.balance, a.reserved,
      coalesce((select sum(amount) from credit_ledger l where l.workspace_id = a.workspace_id), 0)::int as "ledgerBalance",
      coalesce((select sum(reserved_delta) from credit_ledger l where l.workspace_id = a.workspace_id), 0)::int as "ledgerReserved",
      coalesce((select sum(remaining) from credit_lots o where o.workspace_id = a.workspace_id), 0)::int as "lotsRemaining"
    from credit_accounts a`);
  const list = (Array.isArray(rows) ? rows : (rows as { rows: unknown[] }).rows) as {
    workspaceId: string;
    balance: number;
    reserved: number;
    ledgerBalance: number;
    ledgerReserved: number;
    lotsRemaining: number;
  }[];
  return list.filter((r) => Number(r.balance) !== Number(r.ledgerBalance) || Number(r.reserved) !== Number(r.ledgerReserved) || Number(r.balance) !== Number(r.lotsRemaining));
}

export async function listLedger(db: Db, workspaceId: string, limit = 50) {
  return db.select().from(creditLedger).where(eq(creditLedger.workspaceId, workspaceId)).orderBy(desc(creditLedger.id)).limit(limit);
}

/** Open reservations for a workspace (shown as "held"). */
export async function openReservations(db: Db, workspaceId: string) {
  return db.select().from(reservations).where(and(eq(reservations.workspaceId, workspaceId), eq(reservations.status, "open")));
}

/** Lots that still have credits (for "expires on" display). */
export async function activeLots(db: Db, workspaceId: string, now = new Date()) {
  return db
    .select()
    .from(creditLots)
    .where(and(eq(creditLots.workspaceId, workspaceId), gt(creditLots.remaining, 0), or(isNull(creditLots.expiresAt), gt(creditLots.expiresAt, now))));
}
