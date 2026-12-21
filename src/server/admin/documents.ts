import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { appUsers, contacts, documents, properties } from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { assertPropertyWrite } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { getStorage, type StorageProvider } from "@/integrations/storage";
import { markdownToPdf } from "@/server/pdf/markdown-pdf";
import { sniffImage } from "./media";

export const DOCUMENT_KINDS = ["penb", "ownership_extract", "floorplan", "contract_pdf", "handover_protocol", "id_copy", "other"] as const;
export const documentKindLabel: Record<string, string> = {
  penb: "PENB", ownership_extract: "Výpis z KN", floorplan: "Půdorys", contract_pdf: "Smlouva (PDF)",
  handover_protocol: "Předávací protokol", id_copy: "Kopie dokladu", other: "Jiné",
};

/** Kdo vidí dokument (zrcadlí politiky v 0002_rls_storage.sql). */
export function documentReadWhere(u: SessionUser): SQL {
  if (u.role === "admin") return sql`true`;
  if (u.role === "assistant") return sql`${documents.kind} <> 'id_copy'`;
  return sql`(${documents.uploadedBy} = ${u.id}
    or exists (select 1 from properties p where p.id = documents.property_id and p.broker_id = ${u.id})
    or exists (select 1 from contracts c where c.id = documents.contract_id and (c.created_by = ${u.id}
       or exists (select 1 from deals d where d.id = c.deal_id and d.broker_id = ${u.id}))))`;
}

export async function listDocuments(db: AppDb, user: SessionUser, f: { q?: string; kind?: string; expiring?: boolean; propertyId?: string }) {
  const where: SQL[] = [documentReadWhere(user)];
  if (f.kind && (DOCUMENT_KINDS as readonly string[]).includes(f.kind)) where.push(eq(documents.kind, f.kind));
  if (f.expiring) where.push(sql`${documents.validUntil} <= (current_date + 60)`);
  if (f.propertyId) where.push(eq(documents.propertyId, f.propertyId));
  if (f.q) where.push(or(ilike(documents.name, `%${f.q}%`), ilike(properties.refCode, `%${f.q}%`)) ?? sql`true`);
  return db
    .select({
      id: documents.id, kind: documents.kind, name: documents.name, validUntil: documents.validUntil, createdAt: documents.createdAt,
      propertyId: documents.propertyId, ref: properties.refCode, contactId: documents.contactId, contractId: documents.contractId,
      contactFirst: contacts.firstName, contactLast: contacts.lastName, contactCompany: contacts.companyName,
      uploaderFirst: appUsers.firstName, uploaderLast: appUsers.lastName,
    })
    .from(documents)
    .leftJoin(properties, eq(properties.id, documents.propertyId))
    .leftJoin(contacts, eq(contacts.id, documents.contactId))
    .leftJoin(appUsers, eq(appUsers.id, documents.uploadedBy))
    .where(and(...where))
    .orderBy(desc(documents.createdAt))
    .limit(300);
}

/** Obsah dokumentu; každé otevření dokladu totožnosti jde do auditu. Ze seedu chybí soubory – vrátí se zástupné PDF. */
export async function openDocument(db: AppDb, user: SessionUser, id: string, storage: StorageProvider = getStorage()) {
  const [d] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!d) throw new NotFoundError("Dokument neexistuje.");
  const [ok] = await db.select({ id: documents.id }).from(documents).where(and(eq(documents.id, id), documentReadWhere(user)));
  if (!ok) throw new ForbiddenError("K dokumentu nemáte přístup.");
  if (d.kind === "id_copy") await writeAudit(db, { userId: user.id, action: "document.view", entity: "documents", entityId: id, diff: { kind: d.kind } });
  const data = await storage.get("documents", d.path).catch(() => null);
  if (data) return { doc: d, data, type: d.path.endsWith(".pdf") ? "application/pdf" : d.path.endsWith(".png") ? "image/png" : d.path.endsWith(".webp") ? "image/webp" : "image/jpeg" };
  const pdf = await markdownToPdf(`# ${d.name}\n\n> Ukázková data: soubor k tomuto záznamu v demu neexistuje.\n\nTyp: ${documentKindLabel[d.kind] ?? d.kind}`, { title: d.name, footer: "Dvorek & Klíč Reality – ukázka", watermark: "DEMO" });
  return { doc: d, data: pdf, type: "application/pdf" };
}

export const uploadDocumentSchema = z.object({
  kind: z.enum(DOCUMENT_KINDS).refine((k) => k !== "contract_pdf", "Smlouvy se ukládají po podpisu automaticky."),
  name: z.string().trim().min(2, "Vyplňte název.").max(200),
  propertyRef: z.string().trim().regex(/^DK-\d+$/i, "Kód nabídky ve tvaru DK-1234."),
  validUntil: z.iso.date().nullable().default(null),
});

const MAX = 15 * 1024 * 1024;
const isPdf = (b: Uint8Array) => b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;

/** Nahrání dokumentu k nabídce: jen PDF nebo obrázek, k nabídce, kterou smí uživatel upravovat. */
export async function uploadDocument(db: AppDb, user: SessionUser, input: z.infer<typeof uploadDocumentSchema>, file: Uint8Array, storage: StorageProvider = getStorage()) {
  if (input.kind === "id_copy" && user.role === "assistant") throw new ForbiddenError("Kopie dokladů nahrává makléř nebo administrátor.");
  const [p] = await db.select({ id: properties.id }).from(properties).where(ilike(properties.refCode, input.propertyRef)).limit(1);
  if (!p) throw new NotFoundError("Nabídka s tímto kódem neexistuje.");
  await assertPropertyWrite(db, user, p.id);
  if (!file.length || file.length > MAX) throw new ForbiddenError("Soubor musí mít do 15 MB.");
  const ext = isPdf(file) ? "pdf" : sniffImage(file);
  if (!ext) throw new ForbiddenError("Povolené jsou jen PDF a obrázky.");
  const key = `documents/${p.id}/${crypto.randomUUID()}.${ext}`;
  await storage.put("documents", key, file);
  const [row] = await db.insert(documents).values({ kind: input.kind, name: input.name, path: key, propertyId: p.id, validUntil: input.validUntil, uploadedBy: user.id }).returning({ id: documents.id });
  await writeAudit(db, { userId: user.id, action: "document.upload", entity: "documents", entityId: row!.id, diff: { kind: input.kind } });
  return row!;
}
