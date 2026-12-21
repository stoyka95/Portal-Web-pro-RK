"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import { anonymizeContact } from "@/server/admin/gdpr";
import { activitySchema, addActivity, contactSchema, createContact, mergeContacts, setMarketingConsent, updateContact } from "@/server/admin/contacts";

export async function createContactAction(_prev: ActionResult<{ id: string }> | null, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const res = await runAction(async () => createContact(await getDb(), user, contactSchema.parse(formToObject(fd))));
  if (res.ok && res.data) redirect(`/admin/kontakty/${res.data.id}`);
  return res;
}

export async function updateContactAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const raw = formToObject(fd);
    const owner = fd.has("ownerUserId") ? z.uuid().nullable().parse(raw.ownerUserId ?? null) : undefined;
    await updateContact(await getDb(), user, id, contactSchema.parse(raw), owner);
    revalidatePath(`/admin/kontakty/${id}`);
  }, "Uloženo");
}

export async function addActivityAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await addActivity(await getDb(), user, id, activitySchema.parse(formToObject(fd)));
    revalidatePath(`/admin/kontakty/${id}`);
  }, "Zapsáno do historie");
}

export async function consentAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setMarketingConsent(await getDb(), user, id, fd.get("on") === "1");
    revalidatePath(`/admin/kontakty/${id}`);
  }, "Souhlas upraven");
}

export async function mergeAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const { keep, drop } = z.object({ keep: z.uuid(), drop: z.uuid() }).parse(formToObject(fd));
    await mergeContacts(await getDb(), user, keep, drop);
    revalidatePath("/admin/kontakty/duplicity");
  }, "Kontakty sloučeny");
}

export async function anonymizeAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await anonymizeContact(await getDb(), user, z.uuid().parse(id));
    revalidatePath(`/admin/kontakty/${id}`);
    revalidatePath("/admin/kontakty");
  }, "Kontakt anonymizován");
}
