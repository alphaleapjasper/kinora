/**
 * Postgres schema (TECHNICAL_DESIGN.md §11). Drizzle generates the SQL migrations
 * in /drizzle from this file: run `npm run db:generate` after changing it.
 *
 * Auth tables (user, session, account, verification) follow Better Auth's model;
 * the property names must stay as they are because the adapter maps by them.
 */
import { sql } from "drizzle-orm";
import { bigserial, boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { Project } from "@/lib/types";
import type { CostLine } from "@/lib/cost";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => ts("created_at").notNull().defaultNow();

/* ───────────── Auth (Better Auth) ───────────── */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** When the user confirmed they are 18 or older (FR-ACC-002). */
  ageConfirmedAt: ts("age_confirmed_at"),
  uiMode: text("ui_mode").notNull().default("simple"),
  createdAt: created(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ───────────── Tenancy ───────────── */

export const workspaces = pgTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"),
  createdAt: created(),
});

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), check("workspace_members_role", sql`${t.role} in ('owner','admin','editor','viewer')`), index("workspace_members_user_idx").on(t.userId)],
);

/* ───────────── Projects and history ───────────── */

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    format: text("format").notNull(),
    kidsSafe: boolean("kids_safe").notNull().default(false),
    revision: integer("revision").notNull().default(0),
    schemaVersion: integer("schema_version").notNull().default(1),
    doc: jsonb("doc").$type<Project>().notNull(),
    templateId: text("template_id"),
    remixOfProjectId: text("remix_of_project_id"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    /** Soft delete: in Trash for 30 days, then purged (FR-ACC-010). */
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("projects_workspace_updated_idx").on(t.workspaceId, t.updatedAt)],
);

export const projectRevisions = pgTable(
  "project_revisions",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    doc: jsonb("doc").$type<Project>().notNull(),
    /** Named versions are kept forever; unnamed ones follow retention (NFR-REL-005). */
    label: text("label"),
    actor: text("actor").notNull().default("user"),
    userId: text("user_id"),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.revision] })],
);

/* ───────────── Credits ledger (TECHNICAL_DESIGN.md §11.2) ───────────── */

export const creditAccounts = pgTable(
  "credit_accounts",
  {
    workspaceId: text("workspace_id")
      .primaryKey()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    balance: integer("balance").notNull().default(0),
    reserved: integer("reserved").notNull().default(0),
  },
  (t) => [check("credit_accounts_balance", sql`${t.balance} >= 0`), check("credit_accounts_reserved", sql`${t.reserved} >= 0 and ${t.reserved} <= ${t.balance}`)],
);

export const creditLots = pgTable(
  "credit_lots",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    amount: integer("amount").notNull(),
    remaining: integer("remaining").notNull(),
    /** Null = never expires (top-ups). */
    expiresAt: ts("expires_at"),
    createdAt: created(),
  },
  (t) => [check("credit_lots_source", sql`${t.source} in ('plan','topup','grant','promo')`), check("credit_lots_remaining", sql`${t.remaining} >= 0 and ${t.remaining} <= ${t.amount}`), index("credit_lots_ws_idx").on(t.workspaceId)],
);

export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    /** Signed effect on balance. */
    amount: integer("amount").notNull(),
    /** Signed effect on reserved. */
    reservedDelta: integer("reserved_delta").notNull().default(0),
    lotId: text("lot_id"),
    reservationId: text("reservation_id"),
    projectId: text("project_id"),
    idempotencyKey: text("idempotency_key").notNull(),
    label: text("label"),
    actorUserId: text("actor_user_id"),
    reason: text("reason"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("credit_ledger_idem_idx").on(t.idempotencyKey),
    index("credit_ledger_ws_idx").on(t.workspaceId, t.createdAt),
    check("credit_ledger_kind", sql`${t.kind} in ('grant','purchase','reserve','consume','release','refund','expire','adjust')`),
  ],
);

export const quotes = pgTable("quotes", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  projectId: text("project_id"),
  title: text("title").notNull(),
  lines: jsonb("lines").$type<CostLine[]>().notNull(),
  total: integer("total").notNull(),
  createdBy: text("created_by").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

export const reservations = pgTable(
  "reservations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    quoteId: text("quote_id").notNull(),
    projectId: text("project_id"),
    amount: integer("amount").notNull(),
    consumed: integer("consumed").notNull().default(0),
    status: text("status").notNull().default("open"),
    expiresAt: ts("expires_at").notNull(),
    createdAt: created(),
  },
  (t) => [check("reservations_status", sql`${t.status} in ('open','settled','released','expired')`), check("reservations_consumed", sql`${t.consumed} >= 0 and ${t.consumed} <= ${t.amount}`), uniqueIndex("reservations_quote_idx").on(t.quoteId)],
);

export const approvalTokens = pgTable("approval_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  quoteId: text("quote_id").notNull(),
  userId: text("user_id").notNull(),
  usedAt: ts("used_at"),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

/* ───────────── Audit ───────────── */

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    workspaceId: text("workspace_id"),
    actorKind: text("actor_kind").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: created(),
  },
  (t) => [index("audit_log_ws_idx").on(t.workspaceId, t.createdAt)],
);

/* ───────────── Provider connections (bring your own key) ───────────── */

/**
 * A person's own account at a model provider. The key is sealed with AES-256-GCM
 * (server/providers/secrets.ts) and never sent back to the browser.
 */
export const providerConnections = pgTable(
  "provider_connections",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(),
    label: text("label").notNull(),
    secretSealed: text("secret_sealed").notNull(),
    keyHint: text("key_hint").notNull().default(""),
    baseUrl: text("base_url"),
    via: text("via").notNull().default("api_key"),
    status: text("status").notNull().default("ok"),
    lastError: text("last_error"),
    lastCheckedAt: ts("last_checked_at"),
    createdBy: text("created_by").notNull(),
    createdAt: created(),
  },
  (t) => [
    index("provider_connections_ws_idx").on(t.workspaceId),
    check("provider_connections_status", sql`${t.status} in ('ok','failed')`),
    check("provider_connections_via", sql`${t.via} in ('api_key','oauth')`),
  ],
);
