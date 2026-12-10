import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "@/server/db";
import * as schema from "@/server/db/schema";

/** A fresh in-process Postgres with all migrations applied. */
export async function testDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db as unknown as Db;
}

let n = 0;
export async function testUser(db: Db, name = "Maya") {
  const id = `usr_test_${++n}`;
  await db.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true });
  return { id, name, email: `${id}@example.test` };
}
