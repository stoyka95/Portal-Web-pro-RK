"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import { CONTENT_TAG } from "@/server/public/content";
import {
  ROLES, branchSchema, saveAgency, saveAml, saveBooking, saveBranch, setPortalActive, setTemplateReviewed, setUserActive, setUserBranch, setUserRole,
} from "@/server/admin/settings";

const PATH = "/admin/nastaveni";
const num = (v: unknown) => (v === null || v === undefined || v === "" ? undefined : Number(String(v).replace(/\s/g, "").replace(",", ".")));

export async function saveAgencyAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    await saveAgency(await getDb(), user, { name: String(o.name ?? ""), ico: String(o.ico ?? ""), email: String(o.email ?? ""), demo: o.demo === "on",
      insurer: String(o.insurer ?? ""), tradeLicense: String(o.tradeLicense ?? "") });
    updateTag(CONTENT_TAG);
    revalidatePath(PATH);
  }, "Uloženo");
}

export async function saveAmlAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    await saveAml(await getDb(), user, { thresholdEur: num(o.thresholdEur) ?? NaN, rentMonthlyEur: num(o.rentMonthlyEur) ?? NaN, eurCzk: num(o.eurCzk) ?? NaN, retentionYears: num(o.retentionYears) ?? NaN });
    revalidatePath(PATH);
    revalidatePath("/admin/aml");
  }, "Uloženo");
}

export async function saveBookingAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd, ["days"]);
    await saveBooking(await getDb(), user, {
      slotMinutes: num(o.slotMinutes) ?? NaN, bufferMinutes: num(o.bufferMinutes) ?? NaN, fromHour: num(o.fromHour) ?? NaN, toHour: num(o.toHour) ?? NaN,
      days: ((o.days as string[] | undefined) ?? []).map(Number), horizonDays: num(o.horizonDays) ?? NaN,
    });
    revalidatePath(PATH);
  }, "Uloženo");
}

export async function userRoleAction(userId: string, role: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setUserRole(await getDb(), user, z.uuid().parse(userId), z.enum(ROLES).parse(role));
    revalidatePath(PATH);
  }, "Role změněna");
}

export async function userActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setUserActive(await getDb(), user, z.uuid().parse(userId), z.boolean().parse(active));
    revalidatePath(PATH);
  });
}

export async function userBranchAction(userId: string, branchId: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setUserBranch(await getDb(), user, z.uuid().parse(userId), branchId ? z.uuid().parse(branchId) : null);
    revalidatePath(PATH);
  }, "Pobočka uložena");
}

export async function saveBranchAction(id: string | null, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    await saveBranch(await getDb(), user, id ? z.uuid().parse(id) : null, branchSchema.parse({ ...o, address: o.address ?? "", phone: o.phone ?? "", email: o.email ?? "" }));
    updateTag(CONTENT_TAG);
    revalidatePath(PATH);
  }, "Pobočka uložena");
}

export async function portalActiveAction(portalId: string, active: boolean): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setPortalActive(await getDb(), user, z.uuid().parse(portalId), z.boolean().parse(active));
    revalidatePath(PATH);
    revalidatePath("/admin/publikace");
  });
}

export async function templateReviewedAction(templateId: string, reviewed: boolean): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
    await setTemplateReviewed(await getDb(), user, z.uuid().parse(templateId), reviewed ? today : null);
    revalidatePath(PATH);
    revalidatePath("/admin/smlouvy");
  });
}
