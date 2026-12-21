import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import { portalPublications, portalStatsDaily, portals, properties, propertyMedia } from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { assertPropertyWrite } from "@/server/auth/permissions";
import type { SessionUser } from "@/server/auth/types";
import { ConstraintError } from "./properties";
import { getPortalProvider, PortalError, type ListingExport, type PortalProvider } from "@/integrations/portals";
import { siteUrl } from "@/lib/env";

export const publicationStatusLabel: Record<string, string> = {
  queued: "Ve frontě", published: "Zveřejněno", error: "Chyba", withdrawn: "Staženo", expired: "Vypršelo", none: "Nezveřejněno",
};
export const OWN_WEB = "own_web";

export async function activePortals(db: AppDb) {
  return db.select().from(portals).where(eq(portals.active, true)).orderBy(asc(portals.name));
}

/** Řádek za každý aktivní portál – i tam, kde nabídka ještě není. */
export async function publicationRows(db: AppDb, propertyId: string) {
  const ps = await activePortals(db);
  const pubs = await db.select().from(portalPublications).where(eq(portalPublications.propertyId, propertyId));
  return ps.map((p) => ({ portal: p, publication: pubs.find((x) => x.portalId === p.id) ?? null }));
}

/** Export pro portál – bez ulice, čísla domu a přesné polohy. */
async function listingExport(db: AppDb, propertyId: string): Promise<{ status: string; listing: ListingExport }> {
  const [p] = await db.select().from(properties).where(eq(properties.id, propertyId));
  if (!p) throw new ConstraintError("Nabídka neexistuje.");
  const photos = await db.select({ path: propertyMedia.path, width: propertyMedia.width, height: propertyMedia.height })
    .from(propertyMedia).where(and(eq(propertyMedia.propertyId, propertyId), eq(propertyMedia.kind, "photo"))).orderBy(asc(propertyMedia.position));
  const base = siteUrl();
  return {
    status: p.status,
    listing: {
      refCode: p.refCode, offerType: p.offerType, category: p.category, subtype: p.subtype, title: p.title, description: p.description ?? "",
      priceCzk: p.priceCzk, city: p.city, district: p.district, usableArea: p.usableArea, plotArea: p.plotArea, energyClass: p.energyClass,
      photos: photos.map((m) => ({ url: m.path.startsWith("http") ? m.path : `${base}${m.path}`, width: m.width, height: m.height })),
    },
  };
}

type PortalAction = "publish" | "update" | "withdraw";

/**
 * Publikace / aktualizace / stažení na jednom portálu. Chyba portálu se uloží k publikaci
 * srozumitelně a je vidět v adminu i na přehledu.
 */
export async function portalAction(db: AppDb, user: SessionUser, propertyId: string, portalCode: string, action: PortalAction, provider?: PortalProvider) {
  await assertPropertyWrite(db, user, propertyId);
  if (portalCode === OWN_WEB) throw new ConstraintError("Na vlastním webu se nabídka zveřejňuje změnou stavu nabídky.");
  const [portal] = await db.select().from(portals).where(and(eq(portals.code, portalCode), eq(portals.active, true)));
  if (!portal) throw new ConstraintError("Portál není aktivní.");
  const api = provider ?? getPortalProvider(portalCode);
  const [pub] = await db.select().from(portalPublications).where(and(eq(portalPublications.propertyId, propertyId), eq(portalPublications.portalId, portal.id)));
  const { status, listing } = await listingExport(db, propertyId);
  if (action !== "withdraw" && status !== "published" && status !== "reserved") throw new ConstraintError("Na portály jde jen zveřejněná nebo rezervovaná nabídka.");
  if (action === "update" && !pub?.externalId) throw new ConstraintError("Nabídka na portálu ještě není.");

  const save = async (set: Partial<typeof portalPublications.$inferInsert>) => {
    await db.insert(portalPublications).values({ propertyId, portalId: portal.id, ...set })
      .onConflictDoUpdate({ target: [portalPublications.propertyId, portalPublications.portalId], set });
  };
  const now = new Date().toISOString();
  const in30 = new Date(Date.now() + 30 * 86_400_000).toISOString();
  try {
    if (action === "publish") {
      const r = pub?.externalId && pub.status === "published" ? { externalId: pub.externalId, url: pub.externalUrl ?? undefined } : await api.publish(listing);
      await save({ status: "published", externalId: r.externalId, externalUrl: r.url ?? null, publishedAt: now, expiresAt: in30, lastSyncAt: now, lastError: null });
    } else if (action === "update") {
      await api.update(pub!.externalId!, listing);
      await save({ status: "published", lastSyncAt: now, lastError: null, expiresAt: in30 });
    } else {
      if (pub?.externalId) await api.withdraw(pub.externalId);
      await save({ status: "withdrawn", lastSyncAt: now, lastError: null });
    }
  } catch (e) {
    if (!(e instanceof PortalError)) throw e;
    await save({ status: "error", lastError: e.message, lastSyncAt: now });
    await writeAudit(db, { userId: user.id, action: `portal.${action}.error`, entity: "properties", entityId: propertyId, diff: { portal: portalCode, error: e.message } });
    throw new ConstraintError(`${portal.name}: ${e.message}`);
  }
  await writeAudit(db, { userId: user.id, action: `portal.${action}`, entity: "properties", entityId: propertyId, diff: { portal: portalCode } });
}

/** Stáhne statistiky z portálu a uloží je po dnech (opakované volání přepíše stejné dny). */
export async function syncStats(db: AppDb, publicationId: string, from: string, to: string) {
  const [pub] = await db.select({ p: portalPublications, code: portals.code }).from(portalPublications)
    .innerJoin(portals, eq(portals.id, portalPublications.portalId)).where(eq(portalPublications.id, publicationId));
  if (!pub?.p.externalId) return 0;
  const stats = await getPortalProvider(pub.code).fetchStats(pub.p.externalId, from, to);
  for (const s of stats) {
    await db.insert(portalStatsDaily).values({ publicationId, day: s.day, views: s.views, detailViews: s.detailViews, inquiries: s.inquiries })
      .onConflictDoUpdate({ target: [portalStatsDaily.publicationId, portalStatsDaily.day], set: { views: s.views, detailViews: s.detailViews, inquiries: s.inquiries } });
  }
  return stats.length;
}

/** Souhrnná tabulka nabídky × portály (zveřejněné a rezervované nabídky). */
export async function publicationMatrix(db: AppDb, user: SessionUser, onlyMine: boolean, onlyErrors: boolean) {
  const ps = await activePortals(db);
  const props = await db.select({ id: properties.id, ref: properties.refCode, title: properties.title, status: properties.status, brokerId: properties.brokerId })
    .from(properties)
    .where(and(inArray(properties.status, ["published", "reserved"]), onlyMine ? eq(properties.brokerId, user.id) : undefined))
    .orderBy(asc(properties.refCode));
  const pubs = props.length ? await db.select().from(portalPublications).where(inArray(portalPublications.propertyId, props.map((p) => p.id))) : [];
  const rows = props.map((p) => ({ ...p, cells: ps.map((po) => pubs.find((x) => x.propertyId === p.id && x.portalId === po.id) ?? null) }));
  return { portals: ps, rows: onlyErrors ? rows.filter((r) => r.cells.some((c) => c?.status === "error")) : rows };
}

/** Zobrazení a poptávky po portálech za období (volitelně jen jedna nabídka). */
export async function statsByPortal(db: AppDb, from: string, to: string, propertyId?: string) {
  const rows = await db
    .select({
      portal: portals.name, code: portals.code,
      views: sql<number>`coalesce(sum(${portalStatsDaily.views}), 0)::int`,
      detailViews: sql<number>`coalesce(sum(${portalStatsDaily.detailViews}), 0)::int`,
      inquiries: sql<number>`coalesce(sum(${portalStatsDaily.inquiries}), 0)::int`,
    })
    .from(portalStatsDaily)
    .innerJoin(portalPublications, eq(portalPublications.id, portalStatsDaily.publicationId))
    .innerJoin(portals, eq(portals.id, portalPublications.portalId))
    .where(and(gte(portalStatsDaily.day, from), lte(portalStatsDaily.day, to), propertyId ? eq(portalPublications.propertyId, propertyId) : undefined))
    .groupBy(portals.name, portals.code)
    .orderBy(asc(portals.name));
  return rows;
}

/** Denní průběh zobrazení (součet přes portály) pro graf. */
export async function dailyViews(db: AppDb, from: string, to: string, propertyId?: string) {
  return db
    .select({ day: portalStatsDaily.day, views: sql<number>`sum(${portalStatsDaily.views})::int`, inquiries: sql<number>`sum(${portalStatsDaily.inquiries})::int` })
    .from(portalStatsDaily)
    .innerJoin(portalPublications, eq(portalPublications.id, portalStatsDaily.publicationId))
    .where(and(gte(portalStatsDaily.day, from), lte(portalStatsDaily.day, to), propertyId ? eq(portalPublications.propertyId, propertyId) : undefined))
    .groupBy(portalStatsDaily.day)
    .orderBy(asc(portalStatsDaily.day));
}
