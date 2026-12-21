import { defineConfig } from "drizzle-kit";

// Schéma se generuje z databáze (`npm run db:pull`). Zdroj pravdy jsou SQL soubory v db/.
const url = process.env.DATABASE_URL;

export default defineConfig({
  dialect: "postgresql",
  out: "./src/server/db/generated",
  ...(url ? { dbCredentials: { url } } : { driver: "pglite", dbCredentials: { url: "./.data/pglite" } }),
});
