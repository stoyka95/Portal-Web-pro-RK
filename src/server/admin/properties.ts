import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import {
  activities,
  appUsers,
  auditLog,
  contacts,
  contracts,
  contractTemplates,
  inquiries,
  properties,
  propertyMedia,
  propertyPriceHistory,
} from "@/server/db/generated/schema";
import { slugify } from "@/lib/slug";
import { CONDITIONS, CONSTRUCTIONS, ENERGY, FURNISHED, OWNERSHIPS } from "@/lib/filters";
import { diffOf, writeAudit } from "@/server/audit";
import { assertPropertyWrite, canEditProperty } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { zCheckbox, zNumber, zTriState } from "./form-data";

export const PROPERTY_STATUSES = ["draft", "preparing", "published", "reserved", "sold", "rented", "archived"] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const statusLabel: Record<PropertyStatus, string> = {
  draft: "Koncept",
  preparing: "Příprava",
  published: "Zveřejněno",
  reserved: "Rezervováno",
  sold: "Prodáno",
  rented: "Pronajato",
  archived: "Archiv",
};

/** Povolené přechody stavů nabídky. */
export function allowedTransitions(from: PropertyStatus, offerType: string): PropertyStatus[] {
  const closed: PropertyStatus = offerType === "rent" ? "rented" : "sold";
  switch (from) {
    case "draft":
      return ["preparing", "archived"];
    case "preparing":
      return ["draft", "published", "archived"];
    case "published":
      return ["reserved", closed, "preparing", "archived"];
    case "reserved":
      return ["published", closed, "archived"];
    case "sold":
    case "rented":
      return ["archived"];
    case "archived":
      return ["draft"];
  }
}

const PUBLIC_STATUSES: PropertyStatus[] = ["published", "reserved"];
const BUILDINGS = new Set(["flat", "house", "commercial"]);
export const MIN_PHOTOS = 3;
export const MIN_DESCRIPTION = 120;

// ── Seznam ──────────────────────────────────────────────────────────────────
export type PropertyListFilters = { q?: string; status?: string; broker?: string; mine?: boolean; page?: number };

export async function listProperties(db: AppDb, user: SessionUser, f: PropertyListFilters) {
  const where: SQL[] = [];
  if (f.status && (PROPERTY_STATUSES as readonly string[]).includes(f.status)) where.push(eq(properties.status, f.status));
  else if (f.status !== "vse") where.push(sql`${properties.status} <> 'archived'`);
  if (f.mine) where.push(eq(properties.brokerId, user.id));
  else if (f.broker) where.push(eq(properties.brokerId, f.broker));
  if (f.q) {
    const q = `%${f.q}%`;
    where.push(or(ilike(properties.title, q), ilike(properties.refCode, q), ilike(properties.city, q), ilike(properties.district, q)) ?? sql`true`);
  }
  const pageSize = 25;
  const page = Math.max(1, f.page ?? 1);
  const cond = where.length ? and(...where) : undefined;
  const [total] = await db.select({ n: count() }).from(properties).where(cond);
  const rows = await db
    .select({
      id: properties.id,
      refCode: properties.refCode,
      slug: properties.slug,
      title: properties.title,
      status: properties.status,
      offerType: properties.offerType,
      category: properties.category,
      city: properties.city,
      district: properties.district,
      priceCzk: properties.priceCzk,
      priceNote: properties.priceNote,
      brokerId: properties.brokerId,
      brokerFirst: appUsers.firstName,
      brokerLast: appUsers.lastName,
      updatedAt: properties.updatedAt,
      photos: sql<number>`(select count(*)::int from property_media m where m.property_id = ${properties.id} and m.kind = 'photo')`,
      cover: sql<string | null>`(select m.path from property_media m where m.property_id = ${properties.id} and m.kind = 'photo' order by m.is_cover desc, m.position limit 1)`,
      newInquiries: sql<number>`(select count(*)::int from inquiries i where i.property_id = ${properties.id} and i.status = 'new')`,
    })
    .from(properties)
    .leftJoin(appUsers, eq(appUsers.id, properties.brokerId))
    .where(cond)
    .orderBy(desc(properties.updatedAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return {
    total: total?.n ?? 0,
    page,
    pageSize,
    rows: rows.map((r) => ({ ...r, priceCzk: r.priceCzk === null ? null : Number(r.priceCzk), canEdit: canEditProperty(user, r) })),
  };
}

export async function statusCounts(db: AppDb) {
  const rows = await db.select({ status: properties.status, n: count() }).from(properties).groupBy(properties.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<PropertyStatus, number>>;
}

// ── Detail pro editor ───────────────────────────────────────────────────────
export async function getPropertyForEdit(db: AppDb, user: SessionUser, id: string) {
  const [p] = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
  if (!p) throw new NotFoundError("Nabídka neexistuje.");
  const media = await db.select().from(propertyMedia).where(eq(propertyMedia.propertyId, id)).orderBy(asc(propertyMedia.position));
  const [owner] = p.ownerContactId
    ? await db.select({ id: contacts.id, first: contacts.firstName, last: contacts.lastName, company: contacts.companyName })
        .from(contacts).where(eq(contacts.id, p.ownerContactId)).limit(1)
    : [];
  const history = await db.select().from(propertyPriceHistory).where(eq(propertyPriceHistory.propertyId, id)).orderBy(desc(propertyPriceHistory.changedAt));
  return {
    property: { ...p, priceCzk: p.priceCzk === null ? null : Number(p.priceCzk) },
    media,
    owner: owner ? { id: owner.id, name: owner.company ?? [owner.first, owner.last].filter(Boolean).join(" ") } : null,
    priceHistory: history.map((h) => ({ ...h, priceCzk: Number(h.priceCzk) })),
    canEdit: canEditProperty(user, p),
    transitions: canEditProperty(user, p) ? allowedTransitions(p.status as PropertyStatus, p.offerType) : [],
  };
}

export async function brokerOptions(db: AppDb) {
  return db
    .select({ id: appUsers.id, first: appUsers.firstName, last: appUsers.lastName })
    .from(appUsers)
    .where(and(eq(appUsers.active, true), inArray(appUsers.role, ["broker", "admin"])))
    .orderBy(asc(appUsers.lastName));
}

// ── Úpravy ──────────────────────────────────────────────────────────────────
const text = (max: number) => z.string().trim().max(max, `Nejvýše ${max} znaků.`).nullable();

export const propertyPatchSchema = z
  .object({
    title: z.string().trim().min(5, "Název musí mít aspoň 5 znaků.").max(140, "Nejvýše 140 znaků."),
    offerType: z.enum(["sale", "rent", "auction"]),
    category: z.enum(["flat", "house", "land", "commercial", "other"]),
    subtype: text(40),
    summary: text(300),
    description: text(8000),
    priceCzk: zNumber({ min: 0, max: 10_000_000_000 }),
    priceNote: text(120),
    feesCzk: zNumber({ min: 0, max: 1_000_000 }),
    depositCzk: zNumber({ min: 0, max: 10_000_000 }),
    region: text(80),
    city: z.string().trim().min(2, "Vyplňte město.").max(80),
    district: text(80),
    street: text(120),
    houseNo: text(20),
    zip: z.string().trim().regex(/^\d{3} ?\d{2}$/, "PSČ ve tvaru 602 00.").nullable(),
    lat: zNumber({ min: 48, max: 51.2, int: false }),
    lng: zNumber({ min: 12, max: 19, int: false }),
    usableArea: zNumber({ min: 1, max: 100_000 }),
    plotArea: zNumber({ min: 1, max: 10_000_000 }),
    floor: zNumber({ min: -5, max: 100 }),
    floorsTotal: zNumber({ min: 1, max: 100 }),
    ownership: z.enum(OWNERSHIPS).nullable(),
    construction: z.enum(CONSTRUCTIONS).nullable(),
    condition: z.enum(CONDITIONS).nullable(),
    energyClass: z.enum(ENERGY).nullable(),
    energyNote: text(200),
    furnished: z.enum(FURNISHED).nullable(),
    hasBalcony: zCheckbox,
    hasTerrace: zCheckbox,
    hasLoggia: zCheckbox,
    hasCellar: zCheckbox,
    hasGarage: zCheckbox,
    hasParking: zCheckbox,
    hasElevator: zCheckbox,
    hasGarden: zCheckbox,
    hasPool: zCheckbox,
    petsAllowed: zTriState,
    availableFrom: z.iso.date("Datum ve tvaru RRRR-MM-DD.").nullable(),
    featured: zCheckbox,
    brokerId: z.uuid().nullable(),
    ownerContactId: z.uuid().nullable(),
  })
  .partial();

export type PropertyPatch = z.infer<typeof propertyPatchSchema>;

/** Sekce editoru → pole, která sekce posílá (zaškrtávátka chybí, když nejsou zaškrtnutá). */
export const EDITOR_SECTIONS = {
  zaklad: ["title", "offerType", "category", "subtype", "summary", "description"],
  cena: ["priceCzk", "priceNote", "feesCzk", "depositCzk"],
  lokalita: ["region", "city", "district", "street", "houseNo", "zip", "lat", "lng"],
  parametry: ["usableArea", "plotArea", "floor", "floorsTotal", "ownership", "construction", "condition", "energyClass", "energyNote", "furnished", "petsAllowed", "availableFrom"],
  vybaveni: ["hasBalcony", "hasTerrace", "hasLoggia", "hasCellar", "hasGarage", "hasParking", "hasElevator", "hasGarden", "hasPool"],
  prirazeni: ["brokerId", "ownerContactId", "featured"],
} as const satisfies Record<string, readonly (keyof PropertyPatch)[]>;
export type EditorSection = keyof typeof EDITOR_SECTIONS;

/** Posunutá veřejná poloha: 120–280 m od skutečné, stálá pro danou nabídku. */
export function publicPosition(id: string, lat: number, lng: number): [number, number] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = ((h % 360) * Math.PI) / 180;
  const meters = 120 + ((h >>> 9) % 160);
  const dLat = (meters * Math.cos(angle)) / 111_320;
  const dLng = (meters * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180));
  return [Math.round((lat + dLat) * 10_000) / 10_000, Math.round((lng + dLng) * 10_000) / 10_000];
}

export class ConstraintError extends Error {}

function translateDbError(e: unknown): never {
  const msg = e instanceof Error ? `${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : String(e);
  if (msg.includes("published_needs_energy")) throw new ConstraintError("Zveřejněná budova musí mít energetickou třídu (bez průkazu uveďte G).");
  if (msg.includes("published_needs_price")) throw new ConstraintError("Zveřejněná nabídka musí mít cenu nebo poznámku k ceně.");
  throw e;
}

export async function updateProperty(db: AppDb, user: SessionUser, id: string, patch: PropertyPatch) {
  const current = await assertPropertyWrite(db, user, id);
  if (patch.brokerId !== undefined && patch.brokerId !== current.brokerId && user.role !== "admin") {
    throw new ForbiddenError("Makléře nabídky mění jen administrátor.");
  }
  try {
    return await db.transaction(async (tx) => {
      const [before] = await tx.select().from(properties).where(eq(properties.id, id)).for("update");
      if (!before) throw new NotFoundError();
      const values: Partial<typeof properties.$inferInsert> = { ...patch, priceCzk: patch.priceCzk === undefined ? undefined : patch.priceCzk };
      const lat = patch.lat !== undefined ? patch.lat : before.lat;
      const lng = patch.lng !== undefined ? patch.lng : before.lng;
      if (patch.lat !== undefined || patch.lng !== undefined) {
        if (lat !== null && lng !== null) [values.publicLat, values.publicLng] = publicPosition(id, lat, lng);
        else values.publicLat = values.publicLng = null;
      }
      const diff = diffOf({ ...before, priceCzk: before.priceCzk === null ? null : Number(before.priceCzk) } as Record<string, unknown>, patch as Record<string, unknown>);
      if (Object.keys(diff).length === 0) return { changed: false };
      await tx.update(properties).set({ ...values, updatedAt: sql`now()` }).where(eq(properties.id, id));
      if (diff.priceCzk && patch.priceCzk !== null && patch.priceCzk !== undefined) {
        await tx.insert(propertyPriceHistory).values({ propertyId: id, priceCzk: patch.priceCzk, changedBy: user.id });
      }
      await writeAudit(tx, { userId: user.id, action: "property.update", entity: "properties", entityId: id, diff });
      return { changed: true, publicChange: PUBLIC_STATUSES.includes(before.status as PropertyStatus) };
    });
  } catch (e) {
    translateDbError(e);
  }
}

// ── Kontrola před zveřejněním ───────────────────────────────────────────────
export type PublishCheck = { key: string; label: string; ok: boolean; detail?: string; overridable?: boolean };

export async function publishChecks(db: AppDb, id: string): Promise<PublishCheck[]> {
  const [p] = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
  if (!p) throw new NotFoundError();
  const [photos] = await db.select({ n: count() }).from(propertyMedia).where(and(eq(propertyMedia.propertyId, id), eq(propertyMedia.kind, "photo")));
  const [brokerage] = await db
    .select({ n: count() })
    .from(contracts)
    .innerJoin(contractTemplates, eq(contractTemplates.id, contracts.templateId))
    .where(and(eq(contracts.propertyId, id), eq(contracts.status, "signed"), ilike(contractTemplates.code, "brokerage%")));
  const nPhotos = photos?.n ?? 0;
  const descLen = (p.description ?? "").trim().length;
  return [
    { key: "price", label: "Cena nebo poznámka k ceně", ok: p.priceCzk !== null || Boolean(p.priceNote) },
    { key: "description", label: `Popis (aspoň ${MIN_DESCRIPTION} znaků)`, ok: descLen >= MIN_DESCRIPTION, detail: `${descLen} znaků` },
    { key: "photos", label: `Aspoň ${MIN_PHOTOS} fotky`, ok: nPhotos >= MIN_PHOTOS, detail: `${nPhotos} nahráno` },
    {
      key: "energy",
      label: "Energetická třída (u budov)",
      ok: !BUILDINGS.has(p.category) || p.energyClass !== null,
      detail: BUILDINGS.has(p.category) ? undefined : "u pozemku se neuvádí",
    },
    { key: "location", label: "Město a přibližná poloha na mapě", ok: Boolean(p.city) && p.publicLat !== null },
    {
      key: "brokerage",
      label: "Podepsaná zprostředkovatelská smlouva",
      ok: (brokerage?.n ?? 0) > 0,
      detail: "lze potvrdit ručně s důvodem",
      overridable: true,
    },
  ];
}

export async function changePropertyStatus(
  db: AppDb,
  user: SessionUser,
  id: string,
  to: PropertyStatus,
  opts: { brokerageReason?: string | null } = {},
) {
  await assertPropertyWrite(db, user, id);
  const [p] = await db.select({ status: properties.status, offerType: properties.offerType, publishedAt: properties.publishedAt })
    .from(properties).where(eq(properties.id, id)).limit(1);
  if (!p) throw new NotFoundError();
  const from = p.status as PropertyStatus;
  if (!allowedTransitions(from, p.offerType).includes(to)) {
    throw new ConstraintError(`Ze stavu „${statusLabel[from]}“ nejde přejít na „${statusLabel[to]}“.`);
  }
  if (to === "published" && from === "preparing") {
    const checks = await publishChecks(db, id);
    const reason = opts.brokerageReason?.trim();
    const failing = checks.filter((c) => !c.ok && !(c.overridable && reason && reason.length >= 10));
    if (failing.length) throw new ConstraintError(`Nabídku zatím nejde zveřejnit: ${failing.map((c) => c.label.toLowerCase()).join(", ")}.`);
    if (checks.some((c) => c.key === "brokerage" && !c.ok)) {
      await writeAudit(db, { userId: user.id, action: "property.brokerage_override", entity: "properties", entityId: id, diff: { reason } });
    }
  }
  try {
    await db.transaction(async (tx) => {
      await tx.update(properties).set({
        status: to,
        updatedAt: sql`now()`,
        ...(to === "published" && !p.publishedAt ? { publishedAt: sql`now()` } : {}),
      }).where(eq(properties.id, id));
      await tx.insert(activities).values({ type: "status_change", body: `Stav: ${statusLabel[from]} → ${statusLabel[to]}`, userId: user.id, propertyId: id });
      await writeAudit(tx, { userId: user.id, action: "property.status", entity: "properties", entityId: id, diff: { status: { from, to } } });
    });
  } catch (e) {
    translateDbError(e);
  }
  return { from, to };
}

// ── Nová nabídka ────────────────────────────────────────────────────────────
export const newPropertySchema = z.object({
  title: z.string().trim().min(5, "Název musí mít aspoň 5 znaků.").max(140),
  offerType: z.enum(["sale", "rent", "auction"]),
  category: z.enum(["flat", "house", "land", "commercial", "other"]),
  city: z.string().trim().min(2, "Vyplňte město.").max(80),
});

export async function createProperty(db: AppDb, user: SessionUser, input: z.infer<typeof newPropertySchema>) {
  if (user.role === "assistant") throw new ForbiddenError("Nabídky zakládá makléř nebo administrátor.");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('properties.ref_code'))`);
    const [last] = await tx.select({ max: sql<number | null>`max(substring(${properties.refCode} from 4)::int)` }).from(properties)
      .where(sql`${properties.refCode} ~ '^DK-[0-9]+$'`);
    const refCode = `DK-${(last?.max ?? 1000) + 1}`;
    const slug = `${slugify(`${input.title} ${refCode}`)}`;
    const [row] = await tx.insert(properties).values({ ...input, refCode, slug, status: "draft", brokerId: user.role === "broker" ? user.id : null })
      .returning({ id: properties.id });
    if (!row) throw new Error("Nabídku se nepodařilo založit.");
    await writeAudit(tx, { userId: user.id, action: "property.create", entity: "properties", entityId: row.id, diff: { ...input, refCode } });
    return row;
  });
}

// ── Záložky detailu ─────────────────────────────────────────────────────────
export async function propertyInquiries(db: AppDb, id: string) {
  return db
    .select({ id: inquiries.id, kind: inquiries.kind, status: inquiries.status, createdAt: inquiries.createdAt, first: contacts.firstName, last: contacts.lastName, contactId: contacts.id })
    .from(inquiries)
    .innerJoin(contacts, eq(contacts.id, inquiries.contactId))
    .where(eq(inquiries.propertyId, id))
    .orderBy(desc(inquiries.createdAt))
    .limit(100);
}

export async function propertyHistory(db: AppDb, id: string) {
  return db
    .select({ id: auditLog.id, action: auditLog.action, diff: auditLog.diff, createdAt: auditLog.createdAt, first: appUsers.firstName, last: appUsers.lastName })
    .from(auditLog)
    .leftJoin(appUsers, eq(appUsers.id, auditLog.userId))
    .where(and(eq(auditLog.entity, "properties"), eq(auditLog.entityId, id)))
    .orderBy(desc(auditLog.createdAt))
    .limit(100);
}
