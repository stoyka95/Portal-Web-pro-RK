"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import {
  assignInquiry,
  INQUIRY_STATUSES,
  moveInquiry,
  replySchema,
  replyToInquiry,
  taskFromInquiry,
  taskSchema,
  viewingFromInquiry,
  viewingSchema,
} from "@/server/admin/inquiries";
import { localToIso } from "@/lib/time";

const touch = (id?: string) => {
  revalidatePath("/admin/poptavky");
  if (id) revalidatePath(`/admin/poptavky/${id}`);
};

export async function moveInquiryAction(id: string, status: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await moveInquiry(await getDb(), user, z.uuid().parse(id), z.enum(INQUIRY_STATUSES).parse(status));
    touch(id);
  }, "Přesunuto");
}

export async function assignInquiryAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const to = z.uuid().nullable().parse(formToObject(fd).assignedTo ?? null);
    await assignInquiry(await getDb(), user, id, to);
    touch(id);
  }, "Přiřazení uloženo");
}

export async function replyInquiryAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await replyToInquiry(await getDb(), user, id, replySchema.parse(formToObject(fd)));
    touch(id);
  }, "Odpověď je ve frontě k odeslání (v demu se nic neodesílá).");
}

export async function viewingInquiryAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const raw = formToObject(fd);
    const input = viewingSchema.parse({ startsAt: localToIso(raw.date, raw.time), minutes: raw.minutes ?? 45, allowCollision: raw.allowCollision === "on" });
    await viewingFromInquiry(await getDb(), user, id, input);
    touch(id);
  }, "Prohlídka je v kalendáři.");
}

export async function taskInquiryAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const raw = formToObject(fd);
    await taskFromInquiry(await getDb(), user, id, taskSchema.parse({ title: raw.title, dueAt: localToIso(raw.date, raw.time), priority: raw.priority ?? "normal" }));
    touch(id);
  }, "Úkol založen.");
}
