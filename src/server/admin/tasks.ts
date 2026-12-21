import { and, asc, eq, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/server/db/client";
import { appUsers, contacts, emailOutbox, properties, tasks } from "@/server/db/generated/schema";
import { queueEmail } from "@/server/email/outbox";
import { writeAudit } from "@/server/audit";
import { ForbiddenError, NotFoundError, type SessionUser } from "@/server/auth/types";

export const priorityLabel: Record<string, string> = { low: "nízká", normal: "běžná", high: "vysoká" };

/** Úkoly: admin všechny, ostatní přidělené sobě nebo zadané sebou. */
export function taskReadWhere(u: SessionUser): SQL {
  return u.role === "admin" ? sql`true` : (or(eq(tasks.assigneeId, u.id), eq(tasks.createdBy, u.id)) ?? sql`false`);
}

export type TaskFilters = { scope?: "moje" | "zadane" | "vse"; done?: boolean };

export async function listTasks(db: AppDb, user: SessionUser, f: TaskFilters) {
  const where: SQL[] = [taskReadWhere(user)];
  if (f.scope === "moje" || !f.scope) where.push(eq(tasks.assigneeId, user.id));
  if (f.scope === "zadane") where.push(and(eq(tasks.createdBy, user.id), sql`${tasks.assigneeId} <> ${user.id}`) ?? sql`true`);
  where.push(f.done ? isNotNull(tasks.doneAt) : isNull(tasks.doneAt));
  const rows = await db
    .select({
      id: tasks.id, title: tasks.title, dueAt: tasks.dueAt, priority: tasks.priority, doneAt: tasks.doneAt, createdAt: tasks.createdAt,
      assigneeId: tasks.assigneeId, createdBy: tasks.createdBy, propertyId: tasks.propertyId, contactId: tasks.contactId, dealId: tasks.dealId,
      assigneeFirst: appUsers.firstName, assigneeLast: appUsers.lastName,
      propertyTitle: properties.title, propertyRef: properties.refCode,
      contactFirst: contacts.firstName, contactLast: contacts.lastName, contactCompany: contacts.companyName,
    })
    .from(tasks)
    .leftJoin(appUsers, eq(appUsers.id, tasks.assigneeId))
    .leftJoin(properties, eq(properties.id, tasks.propertyId))
    .leftJoin(contacts, eq(contacts.id, tasks.contactId))
    .where(and(...where))
    .orderBy(f.done ? sql`${tasks.doneAt} desc` : sql`${tasks.dueAt} asc nulls last`, asc(tasks.createdAt))
    .limit(300);
  return rows;
}

export const taskInputSchema = z.object({
  title: z.string().trim().min(3, "Vyplňte, co je potřeba udělat.").max(200),
  dueAt: z.iso.datetime({ offset: true }).nullable().default(null),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
  assigneeId: z.uuid().nullable().default(null),
  propertyId: z.uuid().nullable().default(null),
  contactId: z.uuid().nullable().default(null),
  dealId: z.uuid().nullable().default(null),
});

export async function createTask(db: AppDb, user: SessionUser, input: z.infer<typeof taskInputSchema>) {
  const assigneeId = input.assigneeId ?? user.id;
  const [u] = await db.select({ id: appUsers.id }).from(appUsers).where(and(eq(appUsers.id, assigneeId), eq(appUsers.active, true)));
  if (!u) throw new NotFoundError("Uživatel neexistuje.");
  const [row] = await db.insert(tasks).values({ ...input, assigneeId, createdBy: user.id }).returning({ id: tasks.id });
  return row!;
}

async function assertTaskAccess(db: AppDb, user: SessionUser, id: string, mode: "toggle" | "delete") {
  const [t] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!t) throw new NotFoundError("Úkol neexistuje.");
  const allowed = user.role === "admin" || (mode === "toggle" ? t.assigneeId === user.id || t.createdBy === user.id : t.createdBy === user.id);
  if (!allowed) throw new ForbiddenError("Tento úkol vám nepatří.");
  return t;
}

export async function setTaskDone(db: AppDb, user: SessionUser, id: string, done: boolean) {
  await assertTaskAccess(db, user, id, "toggle");
  await db.update(tasks).set({ doneAt: done ? sql`now()` : null }).where(eq(tasks.id, id));
}

export async function deleteTask(db: AppDb, user: SessionUser, id: string) {
  await assertTaskAccess(db, user, id, "delete");
  await db.delete(tasks).where(eq(tasks.id, id));
  await writeAudit(db, { userId: user.id, action: "task.delete", entity: "tasks", entityId: id });
}

/**
 * Připomínky: úkoly s termínem v příštích 24 h (a po termínu), které ještě nejsou hotové.
 * Každý úkol dostane nejvýš jednu připomínku (šablona nese id úkolu). Jen do fronty – v DEMO nic neodchází.
 */
export async function queueTaskReminders(db: AppDb, now = new Date()): Promise<number> {
  const until = new Date(now.getTime() + 86_400_000).toISOString();
  const due = await db
    .select({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt, email: appUsers.email })
    .from(tasks)
    .innerJoin(appUsers, eq(appUsers.id, tasks.assigneeId))
    .where(and(isNull(tasks.doneAt), isNotNull(tasks.dueAt), sql`${tasks.dueAt} <= ${until}::timestamptz`,
      sql`not exists (select 1 from ${emailOutbox} o where o.template = 'task_reminder:' || tasks.id::text)`));
  for (const t of due) {
    await queueEmail(db, t.email, `task_reminder:${t.id}`, `Připomínka: ${t.title}`, `Úkol „${t.title}“ má termín ${t.dueAt}.`);
  }
  return due.length;
}
