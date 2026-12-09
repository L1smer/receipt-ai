import { drizzle } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { randomUUID } from "expo-crypto";
import { openDatabaseSync } from "expo-sqlite";

import type { DbContext } from "./context";
import migrations from "./migrations/migrations";
import * as schema from "./schema";

const sqlite = openDatabaseSync("receipts.db", { enableChangeListener: true });
sqlite.execSync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

const db = drizzle(sqlite, { schema });

export const context: DbContext = { db, newId: randomUUID, now: () => new Date() };

export const runMigrations = () => migrate(db, migrations);
