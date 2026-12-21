"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import { createCalendarEvent, eventResultSchema, eventSchema, rotateFeedToken, setEventResult } from "@/server/admin/calendar";
import { localToIso } from "@/lib/time";

const touch = () => {
  revalidatePath("/admin/kalendar");
  revalidatePath("/admin");
};

export async function createEventAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    const startsAt = localToIso(o.date, o.time);
    const minutes = z.coerce.number().int().min(15).max(600).catch(60).parse(o.minutes);
    await createCalendarEvent(await getDb(), user, eventSchema.parse({
      type: o.type,
      title: o.title,
      startsAt,
      endsAt: startsAt ? new Date(new Date(startsAt).getTime() + minutes * 60_000).toISOString() : null,
      brokerId: o.brokerId || null,
      propertyId: o.propertyId || null,
      dealId: o.dealId || null,
      location: o.location || null,
      allowCollision: o.allowCollision === "on",
    }));
    touch();
  }, "Událost je v kalendáři");
}

export async function eventResultAction(id: string, _prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    await setEventResult(await getDb(), user, z.uuid().parse(id), eventResultSchema.parse({ status: o.status, feedback: o.feedback || null }));
    touch();
  }, "Uloženo");
}

export async function rotateFeedAction(): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await rotateFeedToken(await getDb(), user);
    revalidatePath("/admin/kalendar");
  }, "Nový odkaz je připraven, starý přestal platit.");
}
