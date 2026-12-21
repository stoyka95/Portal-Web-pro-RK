import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { contacts } from "@/server/db/generated/schema";
import type { AppDb } from "@/server/db/client";

export type PersonInput = { name: string; email: string; phone?: string; marketing: boolean };

export function splitName(name: string): { first: string | null; last: string } {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return { first: null, last: parts[0] ?? name };
  return { first: parts.slice(0, -1).join(" "), last: parts.at(-1) ?? name };
}

/**
 * Najde kontakt podle e-mailu, nebo založí nový. Marketingový souhlas se jen přidává,
 * nikdy se tímto formulářem neodebírá (odvolání má vlastní cestu).
 */
export async function findOrCreateContact(db: AppDb, p: PersonInput, ownerUserId: string | null): Promise<string> {
  const email = p.email.trim().toLowerCase();
  const [found] = await db
    .select({ id: contacts.id, phone: contacts.phone, consent: contacts.marketingConsentAt })
    .from(contacts)
    .where(and(sql`lower(${contacts.email}) = ${email}`, isNull(contacts.anonymizedAt)))
    .limit(1);
  if (found) {
    const patch: Partial<typeof contacts.$inferInsert> = {};
    if (!found.phone && p.phone) patch.phone = p.phone;
    if (p.marketing && !found.consent) patch.marketingConsentAt = new Date().toISOString();
    if (Object.keys(patch).length) await db.update(contacts).set(patch).where(eq(contacts.id, found.id));
    return found.id;
  }
  const { first, last } = splitName(p.name);
  const [created] = await db
    .insert(contacts)
    .values({
      firstName: first,
      lastName: last,
      email,
      phone: p.phone || null,
      source: "web",
      ownerUserId,
      gdprBasis: "contract",
      marketingConsentAt: p.marketing ? new Date().toISOString() : null,
    })
    .returning({ id: contacts.id });
  if (!created) throw new Error("Kontakt se nepodařilo založit.");
  return created.id;
}
