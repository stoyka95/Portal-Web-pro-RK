#!/usr/bin/env node
// Stáhne ukázkové fotky podle photos.manifest.json do public/photos/<kategorie>/.
// Spuštění z kořene projektu:  node scripts/download-photos.mjs
// Už stažené soubory přeskočí. Potřebuje Node 20+, žádné balíčky.
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(path.join(root, "scripts/photos.manifest.json"), "utf8"));
const out = path.join(root, "public/photos");
const query = "?auto=format&fit=crop&w=1600&q=80&fm=jpg";

const jobs = Object.entries(manifest.categories).flatMap(([category, photos]) =>
  photos.map((photo) => ({ category, ...photo })),
);

const exists = async (file) => stat(file).then((s) => s.size > 10_000, () => false);
const failed = [];
let done = 0;

async function download({ category, id }) {
  const file = path.join(out, category, `${id}.jpg`);
  if (await exists(file)) return;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(manifest.base + id + query, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!res.headers.get("content-type")?.startsWith("image/")) throw new Error("není obrázek");
      const data = Buffer.from(await res.arrayBuffer());
      if (data.length < 10_000) throw new Error("podezřele malý soubor");
      await writeFile(file, data);
      return;
    } catch (error) {
      if (attempt === 3) failed.push(`${category}/${id}: ${error.message}`);
      else await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

for (const category of Object.keys(manifest.categories)) {
  await mkdir(path.join(out, category), { recursive: true });
}

const queue = [...jobs];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      await download(job);
      process.stdout.write(`\r${++done}/${jobs.length}`);
    }
  }),
);

const saved = [];
for (const j of jobs) {
  if (await exists(path.join(out, j.category, `${j.id}.jpg`))) saved.push(j);
}
const credits = saved.map((j) => `- ${j.category}/${j.id}.jpg — ${j.author} (Unsplash)`).join("\n");
await writeFile(path.join(out, "CREDITS.md"), `# Autoři fotek\n\nLicence: https://unsplash.com/license\n\n${credits}\n`);

console.log(`\nHotovo: ${saved.length} fotek, chyb: ${failed.length}`);
if (failed.length) {
  console.log(failed.join("\n"));
  console.log("Spusťte pak znovu: node seed/generate.mjs (chybějící fotky vynechá).");
  process.exitCode = 1;
}
