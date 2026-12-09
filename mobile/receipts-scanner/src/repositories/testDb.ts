import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs from "sql.js";

import type { DbContext } from "@/db/context";
import * as schema from "@/db/schema";
import { seed } from "@/db/seed";

export { GUEST_USER_ID } from "@/db/seed";

/** A fresh in-memory database, built from the real migration files. Tests only. */
export async function createTestDb(): Promise<DbContext> {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  sqlite.run("PRAGMA foreign_keys = ON;");

  const folder = join(__dirname, "../db/migrations");
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".sql")).sort()) {
    sqlite.run(readFileSync(join(folder, file), "utf8"));
  }

  let lastId = 0;
  const context: DbContext = {
    db: drizzle(sqlite, { schema }),
    newId: () => `id-${++lastId}`,
    now: () => new Date("2026-12-08T18:00:00Z"),
  };
  seed(context);
  return context;
}
