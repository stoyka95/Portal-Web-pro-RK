// npm run db:reset — smaže databázi, spustí migrace a seed, vytvoří ukázková PDF.
// Bez DATABASE_URL pracuje s PGlite v .data/pglite.
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { readSqlFiles } from "../src/server/db/sql-files";
import { samplePdf } from "../src/server/pdf/sample-pdf";

const root = process.cwd();
const storageRoot = path.join(root, "storage");

async function resetPglite(files: string[]): Promise<string[]> {
  const dir = path.join(root, ".data", "pglite");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const pg = new PGlite(dir);
  for (const sql of files) await pg.exec(sql);
  const { rows } = await pg.query<{ path: string; name: string }>("select path, name from documents");
  await pg.close();
  console.log(`PGlite: ${dir}`);
  return rows.map((r) => `${r.path}\t${r.name}`);
}

async function resetPostgres(url: string, files: string[]): Promise<string[]> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql.unsafe("drop schema if exists public cascade; create schema public;");
    for (const file of files) await sql.unsafe(file);
    const rows = await sql<{ path: string; name: string }[]>`select path, name from documents`;
    console.log("PostgreSQL: DATABASE_URL");
    return rows.map((r) => `${r.path}\t${r.name}`);
  } finally {
    await sql.end();
  }
}

const files = await readSqlFiles(root);
const url = process.env.DATABASE_URL;
const docs = url ? await resetPostgres(url, files) : await resetPglite(files);

// Cesty demo/... v datech nemají soubory: vytvoříme jednostránková PDF „UKÁZKA“.
await rm(path.join(storageRoot, "demo"), { recursive: true, force: true });
for (const line of docs) {
  const [docPath, name] = line.split("\t");
  if (!docPath.startsWith("demo/")) continue;
  const target = path.join(storageRoot, docPath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, samplePdf(name));
}
console.log(`Hotovo. Ukázkových PDF: ${docs.length} (storage/demo/)`);
