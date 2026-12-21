"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { getStorage } from "@/integrations/storage";
import { requireUser } from "@/server/auth/session";
import { LISTINGS_TAG } from "@/server/public/listings";
import { forgetSlugStates } from "@/server/public/gone-slugs";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import {
  changePropertyStatus,
  createProperty,
  EDITOR_SECTIONS,
  newPropertySchema,
  PROPERTY_STATUSES,
  propertyPatchSchema,
  updateProperty,
  type EditorSection,
} from "@/server/admin/properties";
import { deleteMedia, reorderMedia, setCover, updateAlt, uploadPhotos } from "@/server/admin/media";
import { portalAction } from "@/server/admin/portals";
import { MAX_REPORT_DAYS, signReportToken } from "@/server/reports/owner-report";
import { assertPropertyWrite } from "@/server/auth/permissions";
import { writeAudit } from "@/server/audit";
import { siteUrl } from "@/lib/env";

const CHECKBOXES = new Set(["hasBalcony", "hasTerrace", "hasLoggia", "hasCellar", "hasGarage", "hasParking", "hasElevator", "hasGarden", "hasPool", "featured"]);

/** Po změně nabídky: obnovit web (cache výpisů a stav slugů) i administraci. */
function afterChange(id: string) {
  updateTag(LISTINGS_TAG);
  forgetSlugStates();
  revalidatePath(`/admin/nabidky/${id}`);
}

export async function createPropertyAction(_prev: ActionResult<{ id: string }> | null, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const res = await runAction(async () => createProperty(await getDb(), user, newPropertySchema.parse(formToObject(fd))));
  if (res.ok && res.data) redirect(`/admin/nabidky/${res.data.id}`);
  return res;
}

export async function savePropertySectionAction(id: string, section: EditorSection, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const raw = formToObject(fd);
    const input: Record<string, unknown> = {};
    for (const key of EDITOR_SECTIONS[section]) {
      if (CHECKBOXES.has(key)) input[key] = raw[key] ?? false;
      else if (fd.has(key)) input[key] = raw[key] ?? null;
    }
    const patch = propertyPatchSchema.parse(input);
    await updateProperty(await getDb(), user, id, patch);
    afterChange(id);
  }, "Uloženo");
}

const statusSchema = z.object({ to: z.enum(PROPERTY_STATUSES), reason: z.string().max(500).nullable().optional() });

export async function changeStatusAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const { to, reason } = statusSchema.parse(formToObject(fd));
    await changePropertyStatus(await getDb(), user, id, to, { brokerageReason: reason });
    afterChange(id);
  }, "Stav změněn");
}

export async function uploadPhotosAction(id: string, _prev: ActionResult<{ count: number }> | null, fd: FormData): Promise<ActionResult<{ count: number }>> {
  const user = await requireUser();
  return runAction(async () => {
    const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    const kind = fd.get("kind") === "floorplan" ? "floorplan" : "photo";
    const prepared = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    const ids = await uploadPhotos(await getDb(), getStorage(), user, id, prepared, kind);
    afterChange(id);
    return { count: ids.length };
  }, "Nahráno");
}

export async function reorderMediaAction(id: string, orderedIds: string[]): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await reorderMedia(await getDb(), user, id, z.array(z.uuid()).max(200).parse(orderedIds));
    afterChange(id);
  }, "Pořadí uloženo");
}

export async function setCoverAction(id: string, mediaId: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setCover(await getDb(), user, id, z.uuid().parse(mediaId));
    afterChange(id);
  }, "Titulní fotka nastavena");
}

export async function updateAltAction(id: string, mediaId: string, alt: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await updateAlt(await getDb(), user, id, z.uuid().parse(mediaId), z.string().max(300).parse(alt));
    afterChange(id);
  }, "Popisek uložen");
}

export async function deleteMediaAction(id: string, mediaIds: string[]): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await deleteMedia(await getDb(), getStorage(), user, id, z.array(z.uuid()).min(1).max(200).parse(mediaIds));
    afterChange(id);
  }, "Smazáno");
}

// ── Publikace na portály a report pro majitele ──────────────────────────────
export async function portalPublishAction(id: string, portalCode: string, action: "publish" | "update" | "withdraw"): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await portalAction(await getDb(), user, z.uuid().parse(id), z.string().max(40).parse(portalCode), z.enum(["publish", "update", "withdraw"]).parse(action));
    revalidatePath(`/admin/nabidky/${id}`);
    revalidatePath("/admin/publikace");
    revalidatePath("/admin");
  }, action === "withdraw" ? "Staženo z portálu" : action === "update" ? "Aktualizováno" : "Zveřejněno na portálu");
}

const reportSchema = z.object({
  from: z.iso.date("Zadejte datum."),
  to: z.iso.date("Zadejte datum."),
  validDays: z.coerce.number().int().min(1).max(30),
  recommendation: z.string().trim().max(1500).default(""),
}).refine((v) => v.from <= v.to, { path: ["to"], message: "Konec musí být po začátku." })
  .refine((v) => (Date.parse(v.to) - Date.parse(v.from)) / 86_400_000 < MAX_REPORT_DAYS, { path: ["to"], message: `Období může mít nejvýše ${MAX_REPORT_DAYS} dní.` });

export async function ownerReportLinkAction(id: string, _prev: ActionResult<{ url: string; expires: string }> | null, fd: FormData): Promise<ActionResult<{ url: string; expires: string }>> {
  const user = await requireUser();
  return runAction(async () => {
    const db = await getDb();
    const propertyId = z.uuid().parse(id);
    await assertPropertyWrite(db, user, propertyId);
    const o = formToObject(fd);
    const v = reportSchema.parse({ ...o, recommendation: o.recommendation ?? "" });
    const e = Date.now() + v.validDays * 86_400_000;
    const token = signReportToken({ p: propertyId, f: v.from, t: v.to, e, r: v.recommendation });
    await writeAudit(db, { userId: user.id, action: "report.link", entity: "properties", entityId: propertyId, diff: { from: v.from, to: v.to, expires: new Date(e).toISOString() } });
    // Odkaz vede na adresu, kde admin právě běží (náhled větve i produkce); pevná adresa má přednost.
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const origin = process.env.NEXT_PUBLIC_SITE_URL ?? (host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : siteUrl());
    return { url: `${origin}/report/${token}`, expires: new Date(e).toISOString() };
  }, "Odkaz je připravený");
}
