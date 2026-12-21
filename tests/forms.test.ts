import { describe, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { calendarEvents, contacts, emailOutbox, inquiries, properties, savedSearches } from "@/server/db/generated/schema";
import { candidateSlots, freeSlots, getBookingSettings } from "@/server/booking/slots";
import { submitBooking, submitInquiry } from "@/server/forms/submit";
import { signToken, verifyToken } from "@/server/watchdog/token";
import { confirmSavedSearch, createSavedSearch, unsubscribeSavedSearch } from "@/server/watchdog/service";
import { matches } from "@/server/watchdog/run";
import { inquirySchema } from "@/server/forms/schemas";

async function publishedWithBroker() {
  const db = await getDb();
  const [p] = await db
    .select({ id: properties.id, slug: properties.slug, brokerId: properties.brokerId })
    .from(properties)
    .where(and(eq(properties.status, "published"), sql`${properties.brokerId} is not null`))
    .limit(1);
  if (!p?.brokerId) throw new Error("seed bez zveřejněné nabídky s makléřem");
  return { db, p: { ...p, brokerId: p.brokerId } };
}

describe("formuláře", () => {
  it("Zod vrací srozumitelné chyby", () => {
    const r = inquirySchema.safeParse({ name: "A", email: "x", phone: "", marketing: false, slug: "a", message: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["name", "email", "message"]));
  });

  it("poptávka založí kontakt, poptávku a e-maily; druhá stejná najde kontakt podle e-mailu", async () => {
    const { db, p } = await publishedWithBroker();
    const input = { name: "Testovací Zájemce", email: "Zajemce.Test@Example.com", phone: "", marketing: false, slug: p.slug, message: "Je nabídka aktuální?" };
    expect((await submitInquiry(db, input)).ok).toBe(true);
    expect((await submitInquiry(db, { ...input, marketing: true })).ok).toBe(true);
    const found = await db.select().from(contacts).where(sql`lower(${contacts.email}) = 'zajemce.test@example.com'`);
    expect(found).toHaveLength(1);
    expect(found[0]?.marketingConsentAt).not.toBeNull();
    const inq = await db.select().from(inquiries).where(eq(inquiries.contactId, found[0]!.id));
    expect(inq).toHaveLength(2);
    expect(inq[0]?.assignedTo).toBe(p.brokerId);
    const mails = await db.select().from(emailOutbox).where(sql`lower(${emailOutbox.toEmail}) = 'zajemce.test@example.com'`);
    expect(mails.length).toBeGreaterThanOrEqual(2);
  });

  it("neveřejnou nabídku nejde poptat", async () => {
    const db = await getDb();
    const [sold] = await db.select({ slug: properties.slug }).from(properties).where(eq(properties.status, "sold")).limit(1);
    const res = await submitInquiry(db, { name: "Jan Novák", email: "jan@example.com", marketing: false, slug: sold!.slug, message: "Dobrý den" });
    expect(res.ok).toBe(false);
  });
});

describe("rezervace prohlídky", () => {
  it("sloty respektují nastavení a jsou v pracovní dny", async () => {
    const db = await getDb();
    const cfg = await getBookingSettings(db);
    const slots = candidateSlots(cfg, new Date("2026-12-21T10:00:00Z"));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) {
      const local = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", weekday: "short", hour: "2-digit", hour12: false }).formatToParts(new Date(s.start));
      const hour = Number(local.find((x) => x.type === "hour")?.value);
      expect(hour).toBeGreaterThanOrEqual(cfg.fromHour);
      expect(hour).toBeLessThan(cfg.toHour);
      expect(["Sat", "Sun"]).not.toContain(local.find((x) => x.type === "weekday")?.value);
    }
  });

  it("dvě souběžné rezervace stejného slotu: projde jen jedna", async () => {
    const { db, p } = await publishedWithBroker();
    const free = await freeSlots(db, p.brokerId);
    const slot = free[0];
    expect(slot).toBeDefined();
    const mk = (n: number) =>
      submitBooking(db, { name: `Zájemce ${n}`, email: `souběh${n}@example.com`, marketing: false, slug: p.slug, start: slot!.start });
    const results = await Promise.allSettled([mk(1), mk(2), mk(3)]);
    const ok = results.filter((r) => r.status === "fulfilled" && r.value.ok);
    expect(ok).toHaveLength(1);
    const events = await db
      .select()
      .from(calendarEvents)
      .where(and(eq(calendarEvents.brokerId, p.brokerId), eq(calendarEvents.startsAt, slot!.start)));
    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe("planned");
    const after = await freeSlots(db, p.brokerId);
    expect(after.some((s) => s.start === slot!.start)).toBe(false);
  });

  it("termín mimo nabízené sloty se odmítne", async () => {
    const { db, p } = await publishedWithBroker();
    await expect(
      submitBooking(db, { name: "Noční Host", email: "noc@example.com", marketing: false, slug: p.slug, start: "2027-01-05T02:13:00.000Z" }),
    ).rejects.toThrow();
  });
});

describe("hlídací pes", () => {
  it("token: platný projde, změněný ne, nejde zaměnit účel", () => {
    const id = "6f1c2e2a-1111-4c2b-9a5e-123456789abc";
    const t = signToken("confirm", id);
    expect(verifyToken("confirm", t)).toBe(id);
    expect(verifyToken("unsubscribe", t)).toBeNull();
    expect(verifyToken("confirm", t.slice(0, -1) + (t.endsWith("a") ? "b" : "a"))).toBeNull();
    expect(verifyToken("confirm", "nesmysl")).toBeNull();
  });

  it("double opt-in a odhlášení", async () => {
    const db = await getDb();
    const id = await createSavedSearch(db, "pes@example.com", "daily", { offerType: "sale", category: "flat", city: "Brno", dispositions: [] });
    const [before] = await db.select().from(savedSearches).where(eq(savedSearches.id, id));
    expect(before?.confirmedAt).toBeNull();
    expect(await confirmSavedSearch(db, signToken("confirm", id))).toBe("ok");
    expect(await confirmSavedSearch(db, "spatny.token")).toBe("invalid");
    expect(await unsubscribeSavedSearch(db, signToken("unsubscribe", id))).toBe("ok");
    const [after] = await db.select().from(savedSearches).where(eq(savedSearches.id, id));
    expect(after?.confirmedAt).not.toBeNull();
    expect(after?.unsubscribedAt).not.toBeNull();
  });

  it("párování nabídky s hledáním", () => {
    const l = { slug: "x", title: "Byt", offerType: "sale", category: "flat", subtype: "2+kk", city: "Brno", priceCzk: 5_000_000, priceNote: null };
    expect(matches({ offerType: "sale", dispositions: [] }, l)).toBe(true);
    expect(matches({ offerType: "rent", dispositions: [] }, l)).toBe(false);
    expect(matches({ offerType: "sale", city: "brno", priceMax: 6_000_000, dispositions: ["2+kk"] }, l)).toBe(true);
    expect(matches({ offerType: "sale", priceMax: 4_000_000, dispositions: [] }, l)).toBe(false);
    expect(matches({ offerType: "sale", dispositions: ["3+kk"] }, l)).toBe(false);
  });
});
