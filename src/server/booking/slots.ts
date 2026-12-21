import "server-only";
import { and, eq, gt, lt, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { calendarEvents, settings } from "@/server/db/generated/schema";
import type { AppDb } from "@/server/db/client";
import { pragueTime, pragueToday } from "@/lib/time";

export const bookingSettingsSchema = z.object({
  slotMinutes: z.number().int().min(15).max(240).default(45),
  bufferMinutes: z.number().int().min(0).max(120).default(15),
  fromHour: z.number().int().min(0).max(23).default(9),
  toHour: z.number().int().min(1).max(24).default(18),
  days: z.array(z.number().int().min(1).max(7)).default([1, 2, 3, 4, 5]),
  horizonDays: z.number().int().min(1).max(60).default(14),
});
export type BookingSettings = z.infer<typeof bookingSettingsSchema>;

export async function getBookingSettings(db: AppDb): Promise<BookingSettings> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "booking"));
  return bookingSettingsSchema.parse(row?.value ?? {});
}

export type Slot = { start: string; end: string };

/** Všechny teoretické sloty podle nastavení (od zítřka, `horizonDays` dní dopředu). */
export function candidateSlots(cfg: BookingSettings, now = new Date()): Slot[] {
  const [y, m, d] = pragueToday(now);
  const out: Slot[] = [];
  const step = cfg.slotMinutes + cfg.bufferMinutes;
  for (let i = 1; i <= cfg.horizonDays; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i));
    const iso = day.getUTCDay() === 0 ? 7 : day.getUTCDay();
    if (!cfg.days.includes(iso)) continue;
    for (let min = cfg.fromHour * 60; min + cfg.slotMinutes <= cfg.toHour * 60; min += step) {
      const start = pragueTime(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), Math.floor(min / 60), min % 60);
      const end = new Date(start.getTime() + cfg.slotMinutes * 60_000);
      out.push({ start: start.toISOString(), end: end.toISOString() });
    }
  }
  return out;
}

const ACTIVE = ["cancelled", "no_show"] as const;

/** Události makléře, které blokují čas (včetně ochranné pauzy). */
async function busyRanges(db: AppDb, brokerId: string, from: Date, to: Date) {
  return db
    .select({ start: calendarEvents.startsAt, end: calendarEvents.endsAt })
    .from(calendarEvents)
    .where(
      and(
        eq(calendarEvents.brokerId, brokerId),
        notInArray(calendarEvents.status, [...ACTIVE]),
        lt(calendarEvents.startsAt, to.toISOString()),
        gt(calendarEvents.endsAt, from.toISOString()),
      ),
    );
}

const overlaps = (slot: Slot, busy: { start: string; end: string }, bufferMs: number) =>
  new Date(slot.start).getTime() < new Date(busy.end).getTime() + bufferMs &&
  new Date(slot.end).getTime() + bufferMs > new Date(busy.start).getTime();

/** Volné sloty = nastavení minus kalendář makléře. */
export async function freeSlots(db: AppDb, brokerId: string, now = new Date()): Promise<Slot[]> {
  const cfg = await getBookingSettings(db);
  const all = candidateSlots(cfg, now);
  if (!all.length) return [];
  const busy = await busyRanges(db, brokerId, new Date(all[0]!.start), new Date(all.at(-1)!.end));
  const buffer = cfg.bufferMinutes * 60_000;
  return all.filter((s) => !busy.some((b) => overlaps(s, b, buffer)));
}

export class SlotTakenError extends Error {}
export class SlotInvalidError extends Error {}

/**
 * Zapíše prohlídku. Uvnitř transakce: zámek na makléře (pg_advisory_xact_lock), kontrola,
 * že slot existuje podle nastavení, a kontrola překryvu. Dvě souběžné rezervace stejného
 * slotu tak projdou nejvýš jednou.
 */
export async function reserveSlot(
  db: AppDb,
  input: { brokerId: string; start: string; propertyId: string; title: string; location: string },
  now = new Date(),
): Promise<{ eventId: string; slot: Slot }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.brokerId}))`);
    const cfg = await getBookingSettings(tx);
    const slot = candidateSlots(cfg, now).find((s) => new Date(s.start).getTime() === new Date(input.start).getTime());
    if (!slot) throw new SlotInvalidError("Tento termín už není k dispozici.");
    const buffer = cfg.bufferMinutes * 60_000;
    const busy = await busyRanges(
      tx,
      input.brokerId,
      new Date(new Date(slot.start).getTime() - buffer),
      new Date(new Date(slot.end).getTime() + buffer),
    );
    if (busy.some((b) => overlaps(slot, b, buffer))) throw new SlotTakenError("Tento termín si mezitím rezervoval někdo jiný.");
    const [ev] = await tx
      .insert(calendarEvents)
      .values({
        type: "viewing",
        title: input.title,
        propertyId: input.propertyId,
        brokerId: input.brokerId,
        startsAt: slot.start,
        endsAt: slot.end,
        location: input.location,
        status: "planned",
      })
      .returning({ id: calendarEvents.id });
    if (!ev) throw new Error("Prohlídku se nepodařilo uložit.");
    return { eventId: ev.id, slot };
  });
}
