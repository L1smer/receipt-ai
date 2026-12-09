import { defineConfig } from "drizzle-kit";

// Run `npm run db:generate` after changing the schema, and commit the new migration.
export default defineConfig({
  dialect: "sqlite",
  driver: "expo",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
});
