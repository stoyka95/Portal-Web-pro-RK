import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import { propertyMedia } from "@/server/db/generated/schema";
import type { StorageProvider } from "@/integrations/storage";
import { writeAudit } from "@/server/audit";
import { assertPropertyWrite } from "@/server/auth/permissions";
import { NotFoundError, type SessionUser } from "@/server/auth/types";
import { ConstraintError } from "./properties";

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTOS_PER_UPLOAD = 20;

/** Typ obrázku podle prvních bajtů (přípona ani Content-Type se neověřují). */
export function sniffImage(b: Uint8Array): "jpg" | "png" | "webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

/** Rozměry z hlavičky PNG/JPEG (WebP a neznámé → null). */
export function imageSize(b: Uint8Array, kind: "jpg" | "png" | "webp"): { width: number; height: number } | null {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (kind === "png" && b.length >= 24) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (kind === "jpg") {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1]!;
      const len = view.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: view.getUint16(i + 5), width: view.getUint16(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}

export type UploadFile = { name: string; bytes: Uint8Array };

export async function uploadPhotos(db: AppDb, storage: StorageProvider, user: SessionUser, propertyId: string, files: UploadFile[], kind: "photo" | "floorplan" = "photo") {
  await assertPropertyWrite(db, user, propertyId);
  if (files.length === 0) throw new ConstraintError("Vyberte aspoň jeden soubor.");
  if (files.length > MAX_PHOTOS_PER_UPLOAD) throw new ConstraintError(`Najednou nejvýše ${MAX_PHOTOS_PER_UPLOAD} souborů.`);
  const prepared = files.map((f) => {
    if (f.bytes.byteLength > MAX_PHOTO_BYTES) throw new ConstraintError(`Soubor ${f.name} je větší než 10 MB.`);
    const type = sniffImage(f.bytes);
    if (!type) throw new ConstraintError(`Soubor ${f.name} není obrázek JPG, PNG ani WebP.`);
    return { ...f, type, size: imageSize(f.bytes, type) };
  });
  const [pos] = await db.select({ max: sql<number | null>`max(${propertyMedia.position})` }).from(propertyMedia).where(eq(propertyMedia.propertyId, propertyId));
  const [hasCover] = await db.select({ id: propertyMedia.id }).from(propertyMedia).where(and(eq(propertyMedia.propertyId, propertyId), eq(propertyMedia.isCover, true))).limit(1);
  let position = (pos?.max ?? -1) + 1;
  const ids: string[] = [];
  for (const [i, f] of prepared.entries()) {
    const key = `${propertyId}/${randomUUID()}.${f.type}`;
    await storage.put("media", key, f.bytes);
    const [row] = await db.insert(propertyMedia).values({
      propertyId,
      kind,
      path: `/media/${key}`,
      alt: f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").slice(0, 120),
      position: position++,
      isCover: kind === "photo" && !hasCover && i === 0,
      width: f.size?.width ?? null,
      height: f.size?.height ?? null,
    }).returning({ id: propertyMedia.id });
    if (row) ids.push(row.id);
  }
  await writeAudit(db, { userId: user.id, action: "media.upload", entity: "properties", entityId: propertyId, diff: { count: ids.length } });
  return ids;
}

async function mediaOf(db: AppDb, propertyId: string, mediaId: string) {
  const [m] = await db.select().from(propertyMedia).where(and(eq(propertyMedia.id, mediaId), eq(propertyMedia.propertyId, propertyId))).limit(1);
  if (!m) throw new NotFoundError("Fotka neexistuje.");
  return m;
}

/** Nové pořadí: seznam id v požadovaném pořadí (musí obsahovat všechna média nabídky). */
export async function reorderMedia(db: AppDb, user: SessionUser, propertyId: string, orderedIds: string[]) {
  await assertPropertyWrite(db, user, propertyId);
  const existing = await db.select({ id: propertyMedia.id }).from(propertyMedia).where(eq(propertyMedia.propertyId, propertyId)).orderBy(asc(propertyMedia.position));
  const known = new Set(existing.map((e) => e.id));
  if (orderedIds.length !== known.size || !orderedIds.every((id) => known.has(id))) {
    throw new ConstraintError("Pořadí neodpovídá fotkám nabídky. Obnovte stránku.");
  }
  await db.transaction(async (tx) => {
    for (const [i, id] of orderedIds.entries()) {
      await tx.update(propertyMedia).set({ position: i }).where(eq(propertyMedia.id, id));
    }
    await writeAudit(tx, { userId: user.id, action: "media.reorder", entity: "properties", entityId: propertyId });
  });
}

export async function setCover(db: AppDb, user: SessionUser, propertyId: string, mediaId: string) {
  await assertPropertyWrite(db, user, propertyId);
  const m = await mediaOf(db, propertyId, mediaId);
  if (m.kind !== "photo") throw new ConstraintError("Titulní může být jen fotka.");
  await db.transaction(async (tx) => {
    await tx.update(propertyMedia).set({ isCover: false }).where(eq(propertyMedia.propertyId, propertyId));
    await tx.update(propertyMedia).set({ isCover: true }).where(eq(propertyMedia.id, mediaId));
    await writeAudit(tx, { userId: user.id, action: "media.cover", entity: "properties", entityId: propertyId, diff: { mediaId } });
  });
}

export async function updateAlt(db: AppDb, user: SessionUser, propertyId: string, mediaId: string, alt: string) {
  await assertPropertyWrite(db, user, propertyId);
  await mediaOf(db, propertyId, mediaId);
  const clean = alt.trim().slice(0, 200);
  if (clean.length < 3) throw new ConstraintError("Popisek musí mít aspoň 3 znaky.");
  await db.update(propertyMedia).set({ alt: clean }).where(eq(propertyMedia.id, mediaId));
}

export async function deleteMedia(db: AppDb, storage: StorageProvider, user: SessionUser, propertyId: string, mediaIds: string[]) {
  await assertPropertyWrite(db, user, propertyId);
  const rows = await db.select().from(propertyMedia).where(and(eq(propertyMedia.propertyId, propertyId), inArray(propertyMedia.id, mediaIds)));
  if (rows.length === 0) return;
  await db.transaction(async (tx) => {
    await tx.delete(propertyMedia).where(inArray(propertyMedia.id, rows.map((r) => r.id)));
    if (rows.some((r) => r.isCover)) {
      const [next] = await tx.select({ id: propertyMedia.id }).from(propertyMedia)
        .where(and(eq(propertyMedia.propertyId, propertyId), eq(propertyMedia.kind, "photo"))).orderBy(asc(propertyMedia.position)).limit(1);
      if (next) await tx.update(propertyMedia).set({ isCover: true }).where(eq(propertyMedia.id, next.id));
    }
    await writeAudit(tx, { userId: user.id, action: "media.delete", entity: "properties", entityId: propertyId, diff: { paths: rows.map((r) => r.path) } });
  });
  for (const r of rows) {
    if (r.path.startsWith("/media/")) await storage.remove("media", r.path.slice("/media/".length));
  }
}
