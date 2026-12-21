import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import type { AppDb } from "@/server/db/client";
import { contacts, deals, properties } from "@/server/db/generated/schema";
import { contactReadWhere, dealReadWhere } from "@/server/auth/permissions";
import type { SessionUser } from "@/server/auth/types";
import { dealStageLabel, type DealStage } from "./deals";

export type SearchHit = { kind: "nabídka" | "kontakt" | "obchod"; label: string; sub: string; href: string };

/** Rychlé hledání pro Ctrl+K – vrací jen to, co uživatel smí vidět. */
export async function globalSearch(db: AppDb, user: SessionUser, raw: string): Promise<SearchHit[]> {
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const [props, people, ds] = await Promise.all([
    db.select({ id: properties.id, ref: properties.refCode, title: properties.title, city: properties.city })
      .from(properties).where(or(ilike(properties.refCode, like), ilike(properties.title, like), ilike(properties.city, like)))
      .orderBy(desc(properties.updatedAt)).limit(6),
    db.select({ id: contacts.id, first: contacts.firstName, last: contacts.lastName, company: contacts.companyName, email: contacts.email, phone: contacts.phone })
      .from(contacts)
      .where(and(contactReadWhere(user), isNull(contacts.anonymizedAt), or(ilike(contacts.lastName, like), ilike(contacts.firstName, like), ilike(contacts.companyName, like), ilike(contacts.email, like), ilike(contacts.phone, like))))
      .limit(6),
    db.select({ id: deals.id, ref: properties.refCode, title: properties.title, stage: deals.stage })
      .from(deals).innerJoin(properties, eq(properties.id, deals.propertyId))
      .where(and(dealReadWhere(user), or(ilike(properties.refCode, like), ilike(properties.title, like))))
      .limit(4),
  ]);
  return [
    ...props.map((p): SearchHit => ({ kind: "nabídka", label: `${p.ref} · ${p.title}`, sub: p.city, href: `/admin/nabidky/${p.id}` })),
    ...people.map((c): SearchHit => ({ kind: "kontakt", label: c.company ?? `${c.first ?? ""} ${c.last ?? ""}`.trim(), sub: c.email ?? c.phone ?? "", href: `/admin/kontakty/${c.id}` })),
    ...ds.map((d): SearchHit => ({ kind: "obchod", label: `${d.ref} · ${d.title}`, sub: dealStageLabel[d.stage as DealStage] ?? d.stage, href: `/admin/obchody/${d.id}` })),
  ];
}
