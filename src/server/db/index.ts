import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

/** Works with node-postgres in the app and PGlite in tests; a transaction is also a Db. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const g = globalThis as unknown as { __kinoraDb?: Db; __kinoraPool?: Pool };

/** True when a database is configured. Without one, Kinora runs in guest mode (browser storage only). */
export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** The app's database, created once per process (survives dev hot reloads). */
export function getDb(): Db {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!g.__kinoraDb) {
    g.__kinoraPool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX ?? 10) });
    g.__kinoraDb = drizzle(g.__kinoraPool, { schema }) as unknown as Db;
  }
  return g.__kinoraDb;
}

export { schema };
