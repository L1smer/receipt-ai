import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type * as schema from "./schema";

/** What repositories need. The app passes expo-sqlite, the tests pass SQLite compiled to WebAssembly. */
export type DbContext = {
  db: BaseSQLiteDatabase<"sync", unknown, typeof schema>;
  newId: () => string;
  now: () => Date;
};
