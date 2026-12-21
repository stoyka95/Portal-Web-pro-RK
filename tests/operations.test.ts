import { describe, expect, it } from "vitest";
import { and, eq, like, ne, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { appUsers, calendarFeeds, contacts, deals, demands, emailOutbox, properties, tasks } from "@/server/db/generated/schema";
import type { Role, SessionUser } from "@/server/auth/types";
import { ForbiddenError } from "@/server/auth/types";
import { getDeal, listDeals, moveDealStage, overdueChecklist, setChecklistItem } from "@/server/admin/deals";
import { createCalendarEvent, feedIcs, getFeedToken, listEvents, rotateFeedToken } from "@/server/admin/calendar";
import { CollisionError } from "@/server/admin/events";
import { createTask, deleteTask, listTasks, queueTaskReminders, setTaskDone } from "@/server/admin/tasks";
import { compareDemand, isMatch, matchesForProperty, sendOutreach } from "@/server/admin/matching";
import { globalSearch } from "@/server/admin/search";
import { dashboardData } from "@/server/admin/dashboard";

async function usersByRole(role: Role): Promise<SessionUser[]> {
  const db = await getDb();
  const rows = await db.select().from(appUsers).where(and(eq(appUsers.role, role), eq(appUsers.active, true)));
  return rows.map((u) => ({ id: u.id, role, firstName: u.firstName, lastName: u.lastName, email: u.email }));
}

describe("obchody", () => {
  it("makléř vidí jen své obchody; cizí nezmění ani přímým voláním", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const mine = await listDeals(db, a!, {});
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((d) => d.brokerId === a!.id)).toBe(true);
    const [foreign] = await db.select().from(deals).where(eq(deals.brokerId, b!.id)).limit(1);
    await expect(getDeal(db, a!, foreign!.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(moveDealStage(db, a!, foreign!.id, "done")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setChecklistItem(db, a!, foreign!.id, "penb", true)).rejects.toBeInstanceOf(ForbiddenError);
    const [assistant] = await usersByRole("assistant");
    const view = await getDeal(db, assistant!, foreign!.id);
    expect(view.canWrite).toBe(false);
  });

  it("kontrolní seznam a fáze: hlídá nesplněné body, zapíše uzavření", async () => {
    const db = await getDb();
    const [a] = await usersByRole("broker");
    const [d] = await db.select().from(deals).where(and(eq(deals.brokerId, a!.id), ne(deals.stage, "done"), ne(deals.stage, "lost"))).limit(1);
    await moveDealStage(db, a!, d!.id, "escrow");
    let view = await getDeal(db, a!, d!.id);
    for (const c of view.checklist) await setChecklistItem(db, a!, d!.id, c.key, false);
    view = await getDeal(db, a!, d!.id);
    expect(view.overdue).toEqual(["ownership_extract", "penb", "reservation", "purchase_contract"]);
    await setChecklistItem(db, a!, d!.id, "penb", true);
    await setChecklistItem(db, a!, d!.id, "penb", true); // opakovaně bez chyby
    view = await getDeal(db, a!, d!.id);
    expect(view.overdue).not.toContain("penb");
    expect(view.checklist.find((c) => c.key === "penb")?.doneAt).toBeTruthy();
    await moveDealStage(db, a!, d!.id, "done");
    view = await getDeal(db, a!, d!.id);
    expect(view.deal.closedAt).toBeTruthy();
    expect(view.activities.some(({ a: act }) => act.body?.includes("Dokončeno"))).toBe(true);
    expect(overdueChecklist("lost", new Set())).toEqual([]);
  });
});

describe("kalendář", () => {
  it("makléř plánuje jen sobě, kolize se hlídá, souběžné rezervace projde jen jedna", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const base = { type: "meeting" as const, title: "Test schůzka", propertyId: null, dealId: null, contactId: null, location: null, allowCollision: false };
    await expect(createCalendarEvent(db, a!, { ...base, brokerId: b!.id, startsAt: "2031-03-03T09:00:00Z", endsAt: "2031-03-03T10:00:00Z" })).rejects.toBeInstanceOf(ForbiddenError);
    const slot = { ...base, brokerId: null, startsAt: "2031-03-04T09:00:00Z", endsAt: "2031-03-04T10:00:00Z" };
    const results = await Promise.allSettled([createCalendarEvent(db, a!, slot), createCalendarEvent(db, a!, slot)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r) => r.status === "rejected");
    expect(failed && failed.status === "rejected" && failed.reason).toBeInstanceOf(CollisionError);
    const ok = await createCalendarEvent(db, a!, { ...slot, allowCollision: true, title: "Vědomá kolize" });
    expect(ok.id).toBeTruthy();
    const list = await listEvents(db, a!, new Date("2031-03-04T00:00:00Z"), new Date("2031-03-05T00:00:00Z"));
    expect(list.filter((e) => e.clash)).toHaveLength(2);
    const others = await listEvents(db, b!, new Date("2031-03-04T00:00:00Z"), new Date("2031-03-05T00:00:00Z"));
    expect(others.find((e) => e.id === ok.id)).toBeUndefined();
  });

  it("iCal: platný odkaz vrací ICS, po výměně starý přestane platit", async () => {
    const db = await getDb();
    const [a] = await usersByRole("broker");
    const token = await getFeedToken(db, a!);
    expect(await getFeedToken(db, a!)).toBe(token);
    const ics = await feedIcs(db, token, new Date("2031-03-01T00:00:00Z"));
    expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(ics).toContain("SUMMARY:Test schůzka");
    expect(ics).toContain("DTSTART:20310304T090000Z");
    expect(ics!.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
    const fresh = await rotateFeedToken(db, a!);
    expect(fresh).not.toBe(token);
    expect(await feedIcs(db, token)).toBeNull();
    expect(await feedIcs(db, fresh)).not.toBeNull();
    expect(await feedIcs(db, "neni-token")).toBeNull();
    const rows = await db.select().from(calendarFeeds).where(eq(calendarFeeds.userId, a!.id));
    expect(rows).toHaveLength(1);
  });
});

describe("úkoly", () => {
  it("cizí úkol nejde odškrtnout ani smazat; připomínka jen jednou", async () => {
    const db = await getDb();
    const [a, b] = await usersByRole("broker");
    const t = await createTask(db, a!, { title: "Zavolat do katastru", dueAt: new Date(Date.now() + 3_600_000).toISOString(), priority: "high", assigneeId: a!.id, propertyId: null, contactId: null, dealId: null });
    await expect(setTaskDone(db, b!, t.id, true)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteTask(db, b!, t.id)).rejects.toBeInstanceOf(ForbiddenError);
    const n1 = await queueTaskReminders(db);
    expect(n1).toBeGreaterThan(0);
    expect(await queueTaskReminders(db)).toBe(0);
    const [mail] = await db.select().from(emailOutbox).where(eq(emailOutbox.template, `task_reminder:${t.id}`));
    expect(mail?.toEmail).toBe(a!.email);
    await setTaskDone(db, a!, t.id, true);
    const open = await listTasks(db, a!, { scope: "moje" });
    expect(open.find((x) => x.id === t.id)).toBeUndefined();
    const assigned = await createTask(db, a!, { title: "Pro kolegu", dueAt: null, priority: "normal", assigneeId: b!.id, propertyId: null, contactId: null, dealId: null });
    await setTaskDone(db, b!, assigned.id, true); // řešitel smí odškrtnout
    await expect(deleteTask(db, b!, assigned.id)).rejects.toBeInstanceOf(ForbiddenError); // smazat jen zadavatel
    await deleteTask(db, a!, assigned.id);
    expect(await db.select().from(tasks).where(eq(tasks.id, assigned.id))).toHaveLength(0);
  });
});

describe("párování", () => {
  const prop = { offerType: "sale", category: "flat", subtype: "2+kk", city: "Brno", priceCzk: 5_000_000, usableArea: 54, plotArea: null };
  const demand = { offerType: "sale", categories: ["flat"], subtypes: ["2+kk", "3+kk"], cities: ["brno"], priceMaxCzk: 5_500_000, areaMin: 50 };

  it("ukáže, co sedí a co ne", () => {
    const c = compareDemand(demand, prop);
    expect(c.every((x) => x.ok)).toBe(true);
    const pricey = compareDemand({ ...demand, priceMaxCzk: 4_000_000 }, prop);
    expect(pricey.find((x) => x.key === "price")?.ok).toBe(false);
    expect(isMatch(pricey)).toBe(true); // jedno kritérium mimo ještě je shoda
    expect(isMatch(compareDemand({ ...demand, priceMaxCzk: 4_000_000, areaMin: 80 }, prop))).toBe(false);
    expect(isMatch(compareDemand({ ...demand, offerType: "rent" }, prop))).toBe(false);
    expect(compareDemand({ ...demand, categories: [], subtypes: [], cities: [], priceMaxCzk: null, areaMin: null }, prop).every((x) => x.ok)).toBe(true);
  });

  it("hromadné oslovení jen se souhlasem a každý nejvýš jednou", async () => {
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const [p] = await db.select().from(properties).where(and(eq(properties.status, "published"), eq(properties.offerType, "sale"), eq(properties.category, "flat"))).limit(1);
    const [withConsent, without] = await db.select().from(contacts).where(sql`${contacts.email} is not null and ${contacts.anonymizedAt} is null`).limit(2);
    await db.update(contacts).set({ marketingConsentAt: sql`now()` }).where(eq(contacts.id, withConsent!.id));
    await db.update(contacts).set({ marketingConsentAt: null }).where(eq(contacts.id, without!.id));
    for (const c of [withConsent!, without!]) {
      await db.insert(demands).values({ contactId: c.id, offerType: "sale", categories: ["flat"], subtypes: [], cities: [p!.city], priceMaxCzk: null, areaMin: null });
    }
    const { matches } = await matchesForProperty(db, admin!, p!.id);
    expect(matches.find((m) => m.contactId === withConsent!.id)?.canContact).toBe(true);
    expect(matches.find((m) => m.contactId === without!.id)?.canContact).toBe(false);
    const r = await sendOutreach(db, admin!, { propertyId: p!.id, contactIds: [withConsent!.id, without!.id], confirmed: true });
    expect(r.queued).toBe(1);
    expect(r.skipped).toBe(1);
    const again = await sendOutreach(db, admin!, { propertyId: p!.id, contactIds: [withConsent!.id], confirmed: true });
    expect(again.queued).toBe(0);
    const mails = await db.select().from(emailOutbox).where(like(emailOutbox.template, `match:${p!.id}:%`));
    expect(mails).toHaveLength(1);
    expect(mails[0]!.body).toContain(`/nemovitost/${p!.slug}`);
  });
});

describe("přehled a hledání", () => {
  it("hledání respektuje oprávnění", async () => {
    const db = await getDb();
    const [a] = await usersByRole("broker");
    const [p] = await db.select().from(properties).limit(1);
    const hits = await globalSearch(db, a!, p!.refCode);
    expect(hits.some((h) => h.href === `/admin/nabidky/${p!.id}`)).toBe(true);
    expect(await globalSearch(db, a!, "x")).toEqual([]);
    const dealHits = (await globalSearch(db, a!, "DK-")).filter((h) => h.kind === "obchod");
    const own = new Set((await listDeals(db, a!, {})).map((d) => `/admin/obchody/${d.id}`));
    expect(dealHits.every((h) => own.has(h.href))).toBe(true);
  });

  it("přehled: makléř bez výkonu ostatních, admin s ním", async () => {
    const db = await getDb();
    const [a] = await usersByRole("broker");
    const [admin] = await usersByRole("admin");
    const mine = await dashboardData(db, a!);
    expect(mine.performance).toBeNull();
    const all = await dashboardData(db, admin!);
    expect(all.performance?.length).toBeGreaterThan(0);
    expect(all.stages.reduce((s, x) => s + x.n, 0)).toBeGreaterThanOrEqual(mine.stages.reduce((s, x) => s + x.n, 0));
  });
});

describe("podotázky počítají správné řádky", () => {
  it("seznam nabídek a kontaktů, viditelnost napojených kontaktů", async () => {
    const { listProperties } = await import("@/server/admin/properties");
    const { listContacts } = await import("@/server/admin/contacts");
    const { contactReadWhere } = await import("@/server/auth/permissions");
    const { inquiries } = await import("@/server/db/generated/schema");
    const db = await getDb();
    const [admin] = await usersByRole("admin");
    const list = await listProperties(db, admin!, { status: "published", page: 1 });
    expect(list.rows.some((r) => r.photos > 0 && r.cover)).toBe(true);
    const owners = await listContacts(db, admin!, { typ: "majitel" });
    expect(owners.rows.length).toBeGreaterThan(0);
    expect(owners.rows.every((c) => c.owns > 0)).toBe(true);
    const perf = (await dashboardData(db, admin!)).performance!;
    expect(perf.some((b) => b.active > 0)).toBe(true);
    // Makléř vidí kontakt z poptávky, kterou má přiřazenou.
    const [b] = await usersByRole("broker");
    const [inq] = await db.select().from(inquiries).where(eq(inquiries.assignedTo, b!.id)).limit(1);
    const seen = await db.select({ id: contacts.id }).from(contacts).where(and(eq(contacts.id, inq!.contactId), contactReadWhere(b!)));
    expect(seen).toHaveLength(1);
  });
});
