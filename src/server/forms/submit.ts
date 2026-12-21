import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { appUsers, eventAttendees, inquiries, properties } from "@/server/db/generated/schema";
import type { AppDb } from "@/server/db/client";
import { queueEmail } from "@/server/email/outbox";
import { reserveSlot } from "@/server/booking/slots";
import { formatDateTime } from "@/lib/time";
import { categoryLabel, type Category } from "@/lib/labels";
import { findOrCreateContact, type PersonInput } from "./contacts";

/** Veřejně viditelná nabídka i s makléřem (jen pro server). */
export async function publicPropertyForForm(db: AppDb, slug: string) {
  const [p] = await db
    .select({
      id: properties.id,
      title: properties.title,
      refCode: properties.refCode,
      city: properties.city,
      district: properties.district,
      brokerId: properties.brokerId,
      brokerEmail: appUsers.email,
      brokerName: appUsers.firstName,
    })
    .from(properties)
    .leftJoin(appUsers, eq(appUsers.id, properties.brokerId))
    .where(and(eq(properties.slug, slug), inArray(properties.status, ["published", "reserved"])))
    .limit(1);
  return p ?? null;
}

const thanks = (name: string) => `Dobrý den, ${name.split(" ")[0]},`;

export async function submitInquiry(db: AppDb, input: PersonInput & { slug: string; message: string }) {
  const p = await publicPropertyForForm(db, input.slug);
  if (!p) return { ok: false as const, message: "Nabídka už není k dispozici." };
  await db.transaction(async (tx) => {
    const contactId = await findOrCreateContact(tx, input, p.brokerId);
    await tx.insert(inquiries).values({
      kind: "property_question",
      propertyId: p.id,
      contactId,
      source: "web",
      message: input.message,
      assignedTo: p.brokerId,
    });
    await queueEmail(
      tx,
      input.email,
      "inquiry_received",
      `Dotaz k nabídce ${p.refCode} jsme přijali`,
      `${thanks(input.name)}\n\nděkujeme za dotaz k nabídce „${p.title}“. Makléř se vám ozve nejpozději další pracovní den.\n\nVaše zpráva:\n${input.message}`,
    );
    if (p.brokerEmail)
      await queueEmail(tx, p.brokerEmail, "inquiry_broker", `Nový dotaz: ${p.refCode}`, `Nový dotaz z webu od ${input.name} (${input.email}${input.phone ? `, ${input.phone}` : ""}).\n\n${input.message}`);
  });
  return { ok: true as const };
}

export async function submitContact(db: AppDb, input: PersonInput & { message: string }) {
  await db.transaction(async (tx) => {
    const contactId = await findOrCreateContact(tx, input, null);
    await tx.insert(inquiries).values({ kind: "contact", contactId, source: "web", message: input.message });
    await queueEmail(tx, input.email, "contact_received", "Vaši zprávu jsme přijali", `${thanks(input.name)}\n\nděkujeme za zprávu. Ozveme se vám nejpozději další pracovní den.\n\n${input.message}`);
  });
}

export async function submitValuation(
  db: AppDb,
  input: PersonInput & { category: Category; city: string; area?: number; message?: string },
) {
  const message = [
    `Odhad ceny: ${categoryLabel[input.category]}, ${input.city}${input.area ? `, ${input.area} m²` : ""}.`,
    input.message ? `\n${input.message}` : "",
  ].join("");
  await db.transaction(async (tx) => {
    const contactId = await findOrCreateContact(tx, input, null);
    await tx.insert(inquiries).values({ kind: "valuation", contactId, source: "web", message });
    await queueEmail(
      tx,
      input.email,
      "valuation_received",
      "Žádost o odhad ceny jsme přijali",
      `${thanks(input.name)}\n\nděkujeme za důvěru. Odhad podložený prodeji v okolí vám pošleme do dvou pracovních dnů; makléř se vám předtím ozve na telefon ${input.phone}.\n\n${message}`,
    );
  });
}

export async function submitBooking(db: AppDb, input: PersonInput & { slug: string; start: string; message?: string }, now = new Date()) {
  const p = await publicPropertyForForm(db, input.slug);
  if (!p || !p.brokerId) return { ok: false as const, message: "U této nabídky teď prohlídku online rezervovat nejde. Zavolejte prosím makléři." };
  const contactId = await findOrCreateContact(db, input, p.brokerId);
  const { eventId, slot } = await reserveSlot(
    db,
    {
      brokerId: p.brokerId,
      start: input.start,
      propertyId: p.id,
      title: `Prohlídka ${p.refCode}: ${input.name}`,
      // Adresa se zájemci sdělí až po potvrzení makléřem; do kalendáře jen lokalita.
      location: [p.city, p.district].filter(Boolean).join(" – "),
    },
    now,
  );
  await db.transaction(async (tx) => {
    await tx.insert(eventAttendees).values({ eventId, contactId });
    await tx.insert(inquiries).values({
      kind: "viewing_request",
      propertyId: p.id,
      contactId,
      source: "web",
      message: `Rezervace prohlídky na ${formatDateTime(slot.start)}.${input.message ? `\n${input.message}` : ""}`,
      assignedTo: p.brokerId,
      status: "viewing",
    });
    await queueEmail(
      tx,
      input.email,
      "viewing_requested",
      `Prohlídka ${p.refCode}: ${formatDateTime(slot.start)}`,
      `${thanks(input.name)}\n\ntermín prohlídky nemovitosti „${p.title}“ máte předběžně rezervovaný na ${formatDateTime(slot.start)}. Makléř ho potvrdí a pošle vám přesnou adresu.`,
    );
    if (p.brokerEmail)
      await queueEmail(tx, p.brokerEmail, "viewing_broker", `Nová rezervace prohlídky ${p.refCode}`, `${input.name} (${input.email}${input.phone ? `, ${input.phone}` : ""}) si rezervoval(a) ${formatDateTime(slot.start)}. Potvrďte prosím v kalendáři.`);
  });
  return { ok: true as const, start: slot.start };
}
