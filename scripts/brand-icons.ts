/** Vygeneruje ikony webu z kresby loga: `npx tsx scripts/brand-icons.ts`. */
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { MARK } from "../src/lib/brand-mark";

const GREEN = "#1a4129";
const KEY = "#c4522c";

/** Čtverec se značkou. `fill` = podíl šířky, `weight` = tloušťka čar (malé ikony potřebují silnější). */
function tile({ fill, weight = MARK.stroke, radius = 0, background = "#ffffff" }: { fill: number; weight?: number; radius?: number; background?: string }): string {
  const size = 1160 / fill;
  const x = 966 - size / 2;
  const y = 965 - size / 2;
  const { cx, cy, r } = MARK.ring;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x.toFixed(0)} ${y.toFixed(0)} ${size.toFixed(0)} ${size.toFixed(0)}" fill="none" stroke-width="${weight}" stroke-miterlimit="10"><rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${size.toFixed(0)}" height="${size.toFixed(0)}" rx="${(radius * size).toFixed(0)}" fill="${background}"/><path stroke="${GREEN}" d="${MARK.house}"/><g stroke="${KEY}"><circle cx="${cx}" cy="${cy}" r="${r}"/><path stroke-linecap="round" d="${MARK.shaft}"/><path d="${MARK.teeth}"/></g></svg>`;
}

/** Do 16–32 px se celá kresba nevejde: zůstane střecha s komínem, zdi, oblouk a klíč. */
function tiny(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="7" fill="#fff"/><path d="M3 15.5 16 4.5l5.5 4.6V5.5H25v6.6l4 3.4M6.5 13v15H10M25.5 13v15H22" stroke="${GREEN}" stroke-width="2.6" stroke-miterlimit="10"/><g stroke="${KEY}" stroke-width="2.6"><circle cx="16" cy="16" r="3.3"/><path d="M16 19.3V29M16 25.5h4"/></g></svg>`;
}

const png = (svg: string, size: number) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png({ compressionLevel: 9, palette: true }).toBuffer();

/** ICO s vloženými PNG. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

async function main() {
  const small = tiny();
  writeFileSync("src/app/icon.svg", small);
  writeFileSync("src/app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(small, size) })))));
  writeFileSync("src/app/apple-icon.png", await png(tile({ fill: 0.74, weight: 46 }), 180));
  writeFileSync("public/brand/icon-192.png", await png(tile({ fill: 0.78, weight: 44, radius: 0.2 }), 192));
  writeFileSync("public/brand/icon-512.png", await png(tile({ fill: 0.78, radius: 0.2 }), 512));
  writeFileSync("public/brand/icon-maskable-512.png", await png(tile({ fill: 0.62 }), 512));
}

void main();
