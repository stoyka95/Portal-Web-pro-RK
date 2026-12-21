import { and, eq, ne, sql } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import { calendarEvents, eventAttendees } from "@/server/db/generated/schema";

export const EVENT_TYPES = ["viewing", "handover", "signing", "meeting", "photoshoot"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const eventTypeLabel: Record<EventType, string> = {
  viewing: "Prohlídka",
  handover: "Předání",
  signing: "Podpis",
  meeting: "Schůzka",
  photoshoot: "Focení",
};

/** Události makléře, které se časově překrývají (zrušené se nepočítají). */
export async function findCollisions(db: AppDb, brokerId: string, startsAt: string, endsAt: string, excludeId?: string) {
  return db
    .select({ id: calendarEvents.id, title: calendarEvents.title, startsAt: calendarEvents.startsAt, endsAt: calendarEvents.endsAt })
    .from(calendarEvents)
    .where(and(
      eq(calendarEvents.brokerId, brokerId),
      sql`${calendarEvents.status} <> 'cancelled'`,
      sql`${calendarEvents.startsAt} < ${endsAt}::timestamptz`,
      sql`${calendarEvents.endsAt} > ${startsAt}::timestamptz`,
      excludeId ? ne(calendarEvents.id, excludeId) : undefined,
    ));
}

export class CollisionError extends Error {
  constructor(public readonly collisions: { title: string; startsAt: string }[]) {
    super(`Termín koliduje: ${collisions.map((c) => c.title).join(", ")}.`);
  }
}

/** Založí událost; kolizi makléře hlídá zámek na makléře v transakci. */
export async function insertEvent(
  db: AppDb,
  e: { type: EventType; title: string; brokerId: string; startsAt: string; endsAt: string; propertyId?: string | null; dealId?: string | null; location?: string | null; contactIds?: string[]; allowCollision?: boolean },
) {
  if (new Date(e.endsAt) <= new Date(e.startsAt)) throw new Error("Konec musí být po začátku.");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${e.brokerId}))`);
    const clash = await findCollisions(tx, e.brokerId, e.startsAt, e.endsAt);
    if (clash.length && !e.allowCollision) throw new CollisionError(clash);
    const [row] = await tx.insert(calendarEvents).values({
      type: e.type, title: e.title, brokerId: e.brokerId, startsAt: e.startsAt, endsAt: e.endsAt,
      propertyId: e.propertyId ?? null, dealId: e.dealId ?? null, location: e.location ?? null,
    }).returning({ id: calendarEvents.id });
    if (!row) throw new Error("Událost se nepodařilo uložit.");
    for (const contactId of new Set(e.contactIds ?? [])) {
      await tx.insert(eventAttendees).values({ eventId: row.id, contactId });
    }
    return row;
  });
}

export const eventStatusLabel: Record<string, string> = {
  planned: "Naplánováno", confirmed: "Potvrzeno", done: "Proběhlo", cancelled: "Zrušeno", no_show: "Nedorazil",
};
