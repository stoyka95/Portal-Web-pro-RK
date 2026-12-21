import { readFile } from "node:fs/promises";
import path from "node:path";

/** SQL soubory, které tvoří databázi (v tomto pořadí). Zdroj pravdy o schématu je `db/`. */
export async function readSqlFiles(root = process.cwd()): Promise<string[]> {
  return Promise.all([
    readFile(path.join(root, "db", "migrations", "0001_core.sql"), "utf8"),
    readFile(path.join(root, "db", "migrations", "0003_deal_checklist.sql"), "utf8"),
    readFile(path.join(root, "seed", "seed.sql"), "utf8"),
  ]);
}
