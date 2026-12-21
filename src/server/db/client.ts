import "server-only";
import path from "node:path";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "./generated/schema";
import { readSqlFiles } from "./sql-files";

/**
 * Databáze aplikace (Drizzle).
 * - `DATABASE_URL` → běžný PostgreSQL (postgres.js)
 * - jinak PGlite: lokálně `.data/pglite` (vytvoří `npm run db:reset`),
 *   na Vercelu nebo s `PGLITE_MEMORY=true` v paměti: ze snímku z buildu,
 *   a když chybí, naplněná migrací a seedem.
 */
export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

const PGLITE_DIR = path.join(process.cwd(), ".data", "pglite");

async function createPglite(): Promise<AppDb> {
  const inMemory = process.env.PGLITE_MEMORY === "true" || Boolean(process.env.VERCEL);
  if (inMemory) {
    // Cesta je pevná, aby build netrasoval celý projekt (soubor přidává outputFileTracingIncludes).
    const snapshot = path.join(process.cwd(), ".data", "snapshot.tar.gz");
    if (existsSync(snapshot)) {
      // Rychlá cesta: hotová databáze ze snímku z buildu (bez initdb a seedu).
      const client = new PGlite({ loadDataDir: new Blob([await readFile(snapshot)]) });
      await client.waitReady;
      return drizzlePglite({ client, schema });
    }
    const client = new PGlite();
    for (const file of await readSqlFiles()) await client.exec(file);
    return drizzlePglite({ client, schema });
  }
  if (!existsSync(PGLITE_DIR)) {
    throw new Error("Databáze neexistuje. Spusťte nejdřív: npm run db:reset");
  }
  return drizzlePglite({ client: new PGlite(PGLITE_DIR), schema });
}

const globalForDb = globalThis as unknown as { rkDb?: Promise<AppDb> };

export function getDb(): Promise<AppDb> {
  if (!globalForDb.rkDb) {
    const url = process.env.DATABASE_URL;
    const created: Promise<AppDb> = url
      ? Promise.resolve(drizzlePostgres({ client: postgres(url, { max: 5 }), schema }))
      : createPglite();
    created.catch(() => {
      globalForDb.rkDb = undefined;
    });
    globalForDb.rkDb = created;
  }
  return globalForDb.rkDb;
}
