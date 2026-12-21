import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, count, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { pragueTime } from "@/lib/time";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { appUsers, calendarEvents, inquiries, properties } from "@/server/db/generated/schema";
import { dailyViews, statsByPortal } from "@/server/admin/portals";

const DEV_SECRET = "dev-only-report-secret-zmente-v-env";
function secret(): string {
  const s = process.env.REPORT_SECRET ?? process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE === "false") throw new Error("Chybí REPORT_SECRET nebo AUTH_SECRET.");
  return DEV_SECRET;
}

export const MAX_REPORT_DAYS = 30;

const payloadSchema = z.object({
  p: z.uuid(),
  f: z.iso.date(),
  t: z.iso.date(),
  e: z.number().int(),
  r: z.string().max(1500).default(""),
});
export type ReportPayload = z.infer<typeof payloadSchema>;

const mac = (body: string) => createHmac("sha256", `${secret()}:owner-report`).update(body).digest("base64url");

/** Tajný odkaz bez tabulky: podepsaná data reportu včetně expirace. */
export function signReportToken(p: ReportPayload): string {
  const body = Buffer.from(JSON.stringify(payloadSchema.parse(p))).toString("base64url");
  return `${body}.${mac(body)}`;
}

export function verifyReportToken(token: string, now = Date.now()): ReportPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig || token.length > 4000) return null;
  const expected = Buffer.from(mac(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = payloadSchema.parse(JSON.parse(Buffer.from(body, "base64url").toString("utf8")));
    return p.e > now ? p : null;
  } catch {
    return null;
  }
}

/**
 * Data reportu pro majitele. Záměrně bez jmen, e-mailů a telefonů zájemců
 * a bez přesné adresy – jen čísla a zpětná vazba z prohlídek.
 */
export async function ownerReportData(db: AppDb, p: { propertyId: string; from: string; to: string }) {
  const [prop] = await db
    .select({ title: properties.title, refCode: properties.refCode, city: properties.city, district: properties.district, status: properties.status,
      priceCzk: properties.priceCzk, offerType: properties.offerType, publishedAt: properties.publishedAt, brokerFirst: appUsers.firstName, brokerLast: appUsers.lastName, brokerPhone: appUsers.phone })
    .from(properties).leftJoin(appUsers, eq(appUsers.id, properties.brokerId)).where(eq(properties.id, p.propertyId));
  if (!prop) return null;
  const [fy, fm, fd] = p.from.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = p.to.split("-").map(Number) as [number, number, number];
  const fromTs = pragueTime(fy, fm, fd).toISOString();
  const toTs = pragueTime(ty, tm, td + 1).toISOString();
  const [portals, daily, inqBySource, viewings] = await Promise.all([
    statsByPortal(db, p.from, p.to, p.propertyId),
    dailyViews(db, p.from, p.to, p.propertyId),
    db.select({ source: inquiries.source, n: count() }).from(inquiries)
      .where(and(eq(inquiries.propertyId, p.propertyId), gte(inquiries.createdAt, fromTs), lt(inquiries.createdAt, toTs))).groupBy(inquiries.source),
    db.select({ startsAt: calendarEvents.startsAt, status: calendarEvents.status, feedback: calendarEvents.feedback }).from(calendarEvents)
      .where(and(eq(calendarEvents.propertyId, p.propertyId), eq(calendarEvents.type, "viewing"), inArray(calendarEvents.status, ["done", "no_show", "planned", "confirmed"]),
        gte(calendarEvents.startsAt, fromTs), lt(calendarEvents.startsAt, toTs)))
      .orderBy(desc(calendarEvents.startsAt)),
  ]);
  const totals = portals.reduce((a, r) => ({ views: a.views + r.views, detailViews: a.detailViews + r.detailViews }), { views: 0, detailViews: 0 });
  return {
    property: prop,
    portals, daily, totals,
    inquiries: inqBySource.reduce((a, r) => a + r.n, 0),
    inquiriesBySource: inqBySource,
    viewings: viewings.map((v) => ({ at: v.startsAt, status: v.status, feedback: v.feedback })),
  };
}
