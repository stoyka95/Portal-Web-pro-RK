"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { runAction } from "@/server/admin/run-action";
import { formToObject, type ActionResult } from "@/server/admin/form-data";
import { createTask, deleteTask, setTaskDone, taskInputSchema } from "@/server/admin/tasks";
import { localToIso } from "@/lib/time";

const touch = () => {
  revalidatePath("/admin/ukoly");
  revalidatePath("/admin");
};

export async function toggleTaskAction(id: string, done: boolean): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await setTaskDone(await getDb(), user, z.uuid().parse(id), z.boolean().parse(done));
    touch();
  });
}

export async function deleteTaskAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await deleteTask(await getDb(), user, z.uuid().parse(id));
    touch();
  }, "Úkol smazán");
}

export async function createTaskAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const o = formToObject(fd);
    await createTask(await getDb(), user, taskInputSchema.parse({
      title: o.title,
      dueAt: localToIso(o.date, o.time ?? "17:00"),
      priority: o.priority || "normal",
      assigneeId: o.assigneeId || null,
    }));
    touch();
  }, "Úkol založen");
}
