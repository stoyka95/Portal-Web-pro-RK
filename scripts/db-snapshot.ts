// npm run db:snapshot — připraví snímek databáze v paměti (migrace + seed) pro produkční build.
// Na Vercelu se databáze načte ze snímku za ~0,6 s místo zakládání a plnění (~2,3 s) při každém studeném startu.
// Zdroj pravdy zůstávají SQL soubory v db/ a seed/; snímek se z nich vytváří při každém buildu.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { readSqlFiles } from "../src/server/db/sql-files";
import { SNAPSHOT_FILE } from "../src/server/db/snapshot-path";

async function main(): Promise<void> {
  const started = performance.now();
  const pg = new PGlite();
  for (const sql of await readSqlFiles()) await pg.exec(sql);
  const dump = await pg.dumpDataDir("gzip");
  await pg.close();
  const target = path.join(process.cwd(), SNAPSHOT_FILE);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(await dump.arrayBuffer()));
  console.log(`Snímek databáze: ${SNAPSHOT_FILE} (${Math.round(performance.now() - started)} ms)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
