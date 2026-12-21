import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { appUsers, calendarEvents, calendarFeeds, contacts, eventAttendees, properties } from "@/server/db/generated/schema";
import { writeAudit } from "@/server/audit";
import { isStaffAll } from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";
import { EVENT_TYPES, insertEvent } from "./events";

/** Události viditelné uživateli: admin a asistentka všechny, makléř své. */
export function eventReadWhere(u: SessionUser): SQL {
  return isStaffAll(u) ? sql`true` : eq(calendarEvents.brokerId, u.id);
}

export async function listEvents(db: AppDb, user: SessionUser, from: Date, to: Date, brokerId?: string) {
  const where: SQL[] = [eventReadWhere(user), sql`${calendarEvents.startsAt} < ${to.toISOString()}::timestamptz`, sql`${calendarEvents.endsAt} > ${from.toISOString()}::timestamptz`];
  if (brokerId && /^[0-9a-f-]{36}$/.test(brokerId)) where.push(eq(calendarEvents.brokerId, brokerId));
  const rows = await db
    .select({
      id: calendarEvents.id, type: calendarEvents.type, title: calendarEvents.title, startsAt: calendarEvents.startsAt, endsAt: calendarEvents.endsAt,
      status: calendarEvents.status, location: calendarEvents.location, feedback: calendarEvents.feedback, brokerId: calendarEvents.brokerId,
      propertyId: calendarEvents.propertyId, dealId: calendarEvents.dealId, brokerFirst: appUsers.firstName, brokerLast: appUsers.lastName,
    })
    .from(calendarEvents)
    .leftJoin(appUsers, eq(appUsers.id, calendarEvents.brokerId))
    .where(and(...where))
    .orderBy(asc(calendarEvents.startsAt))
    .limit(1000);
  // Kolize: překryv s jinou nezrušenou událostí téhož makléře.
  const byBroker = new Map<string, typeof rows>();
  for (const r of rows) byBroker.set(r.brokerId, [...(byBroker.get(r.brokerId) ?? []), r]);
  const clashing = new Set<string>();
  for (const list of byBroker.values()) {
    const active = list.filter((e) => e.status !== "cancelled");
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i]!, b = active[j]!;
        if (new Date(b.startsAt) >= new Date(a.endsAt)) continue;
        if (new Date(a.startsAt) < new Date(b.endsAt)) {
          clashing.add(a.id);
          clashing.add(b.id);
        }
      }
    }
  }
  return rows.map((r) => ({ ...r, brokerName: r.brokerFirst ? `${r.brokerFirst} ${r.brokerLast}` : "", clash: clashing.has(r.id) }));
}
export type CalendarEvent = Awaited<ReturnType<typeof listEvents>>[number];

export const eventSchema = z.object({
  type: z.enum(EVENT_TYPES),
  title: z.string().trim().min(3, "Vyplňte název.").max(200),
  startsAt: z.iso.datetime({ offset: true, error: "Vyplňte začátek." }),
  endsAt: z.iso.datetime({ offset: true, error: "Vyplňte konec." }),
  brokerId: z.uuid().nullable().default(null),
  propertyId: z.uuid().nullable().default(null),
  dealId: z.uuid().nullable().default(null),
  contactId: z.uuid().nullable().default(null),
  location: z.string().trim().max(200).nullable().default(null),
  allowCollision: z.boolean().default(false),
}).refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { path: ["endsAt"], message: "Konec musí být po začátku." });

export async function createCalendarEvent(db: AppDb, user: SessionUser, input: z.infer<typeof eventSchema>) {
  const brokerId = user.role === "broker" ? user.id : (input.brokerId ?? user.id);
  if (user.role === "broker" && input.brokerId && input.brokerId !== user.id) throw new ForbiddenError("Makléř plánuje jen do svého kalendáře.");
  const ev = await insertEvent(db, { ...input, brokerId, contactIds: input.contactId ? [input.contactId] : [] });
  await writeAudit(db, { userId: user.id, action: "event.create", entity: "calendar_events", entityId: ev.id });
  return ev;
}

async function assertEventWrite(db: AppDb, user: SessionUser, id: string) {
  const [e] = await db.select({ id: calendarEvents.id, brokerId: calendarEvents.brokerId }).from(calendarEvents).where(eq(calendarEvents.id, id)).limit(1);
  if (!e) throw new NotFoundError("Událost neexistuje.");
  if (!isStaffAll(user) && e.brokerId !== user.id) throw new ForbiddenError("Událost patří jinému makléři.");
  return e;
}

export const eventResultSchema = z.object({
  status: z.enum(["planned", "confirmed", "done", "cancelled", "no_show"]),
  feedback: z.string().trim().max(2000).nullable().default(null),
});

/** Po prohlídce: stav a zpětná vazba (zapíše se i do historie kontaktů). */
export async function setEventResult(db: AppDb, user: SessionUser, id: string, input: z.infer<typeof eventResultSchema>) {
  await assertEventWrite(db, user, id);
  await db.update(calendarEvents).set({ status: input.status, feedback: input.feedback }).where(eq(calendarEvents.id, id));
  await writeAudit(db, { userId: user.id, action: "event.result", entity: "calendar_events", entityId: id, diff: input });
}

export async function getEvent(db: AppDb, user: SessionUser, id: string) {
  const [e] = await db.select().from(calendarEvents).where(and(eq(calendarEvents.id, id), eventReadWhere(user))).limit(1);
  if (!e) throw new NotFoundError("Událost neexistuje nebo k ní nemáte přístup.");
  const attendees = await db.select({ id: contacts.id, firstName: contacts.firstName, lastName: contacts.lastName, companyName: contacts.companyName, phone: contacts.phone, rsvp: eventAttendees.rsvp })
    .from(eventAttendees).innerJoin(contacts, eq(contacts.id, eventAttendees.contactId)).where(eq(eventAttendees.eventId, id));
  const [p] = e.propertyId ? await db.select({ id: properties.id, title: properties.title, refCode: properties.refCode }).from(properties).where(eq(properties.id, e.propertyId)) : [];
  return { event: e, attendees, property: p ?? null };
}

// ── iCal ────────────────────────────────────────────────────────────────────
export async function getFeedToken(db: AppDb, user: SessionUser): Promise<string> {
  const [f] = await db.select().from(calendarFeeds).where(eq(calendarFeeds.userId, user.id)).limit(1);
  if (f) return f.token;
  const [row] = await db.insert(calendarFeeds).values({ userId: user.id }).onConflictDoNothing().returning();
  if (row) return row.token;
  const [again] = await db.select().from(calendarFeeds).where(eq(calendarFeeds.userId, user.id)).limit(1);
  return again!.token;
}

/** Zneplatní starý odkaz a vydá nový. */
export async function rotateFeedToken(db: AppDb, user: SessionUser): Promise<string> {
  const token = randomUUID();
  await db.insert(calendarFeeds).values({ userId: user.id, token })
    .onConflictDoUpdate({ target: calendarFeeds.userId, set: { token, createdAt: sql`now()` } });
  await writeAudit(db, { userId: user.id, action: "calendar.feed_rotate", entity: "calendar_feeds", entityId: user.id });
  return token;
}

const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsDate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
/** Řádky ICS delší než 75 oktetů se zalamují (RFC 5545). */
function fold(line: string): string {
  const bytes = Buffer.from(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let chunk = "";
  for (const ch of line) {
    if (Buffer.byteLength(chunk + ch) > (out.length ? 74 : 75)) {
      out.push(chunk);
      chunk = "";
    }
    chunk += ch;
  }
  out.push(chunk);
  return out.join("\r\n ");
}

export async function feedIcs(db: AppDb, token: string, now = new Date()): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/.test(token)) return null;
  const [f] = await db.select({ userId: calendarFeeds.userId }).from(calendarFeeds).where(eq(calendarFeeds.token, token)).limit(1);
  if (!f) return null;
  const [u] = await db.select({ active: appUsers.active, first: appUsers.firstName, last: appUsers.lastName }).from(appUsers).where(eq(appUsers.id, f.userId));
  if (!u?.active) return null;
  const from = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const to = new Date(now.getTime() + 180 * 86_400_000).toISOString();
  const rows = await db.select().from(calendarEvents)
    .where(and(eq(calendarEvents.brokerId, f.userId), sql`${calendarEvents.startsAt} between ${from}::timestamptz and ${to}::timestamptz`, inArray(calendarEvents.status, ["planned", "confirmed", "done"])))
    .orderBy(asc(calendarEvents.startsAt));
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dvorek & Klic Reality//Admin//CS", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(`D&K – ${u.first} ${u.last}`)}`, "X-WR-TIMEZONE:Europe/Prague",
  ];
  for (const e of rows) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@dvorek-klic.example`,
      `DTSTAMP:${icsDate(now.toISOString())}`,
      `DTSTART:${icsDate(e.startsAt)}`,
      `DTEND:${icsDate(e.endsAt)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      ...(e.location ? [`LOCATION:${icsEscape(e.location)}`] : []),
      `STATUS:${e.status === "planned" ? "TENTATIVE" : "CONFIRMED"}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
