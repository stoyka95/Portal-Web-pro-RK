import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { assigneeOptions } from "@/server/admin/inquiries";
import { listTasks, priorityLabel } from "@/server/admin/tasks";
import { createTaskAction, deleteTaskAction, toggleTaskAction } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { ActionButton, QuickCheck } from "@/components/admin/quick-controls";
import { Empty, Field, PageHeader, Panel, Pill, inputClass } from "@/components/admin/ui";
import { formatDateTime, pragueToday } from "@/lib/time";

export const metadata: Metadata = { title: "Úkoly" };

type SP = { rozsah?: string; hotove?: string };

export default async function TasksPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const scope = sp.rozsah === "zadane" || (sp.rozsah === "vse" && user.role === "admin") ? sp.rozsah : "moje";
  const done = sp.hotove === "1";
  const [rows, users] = await Promise.all([listTasks(db, user, { scope, done }), assigneeOptions(db)]);
  const now = new Date().toISOString();
  const [y, m, d] = pragueToday();
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const tabs = [
    { key: "moje", label: "Moje" },
    { key: "zadane", label: "Zadané ostatním" },
    ...(user.role === "admin" ? [{ key: "vse", label: "Všechny" }] : []),
  ];
  const href = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/admin/ukoly?${p.toString()}`;
  };

  return (
    <>
      <PageHeader title="Úkoly" eyebrow="Co je potřeba udělat">
        {rows.length} {done ? "hotových" : "otevřených"} · připomínka přijde e-mailem den před termínem
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <Link key={t.key} href={href({ rozsah: t.key === "moje" ? undefined : t.key })} aria-current={scope === t.key ? "page" : undefined}
                className="rounded-full border border-line px-3 py-1.5 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">{t.label}</Link>
            ))}
            <Link href={href({ hotove: done ? undefined : "1" })} className="ml-auto rounded-full border border-line px-3 py-1.5 text-sm">{done ? "Zobrazit otevřené" : "Zobrazit hotové"}</Link>
          </div>
          {rows.length === 0 ? <Empty>{done ? "Zatím nic hotového." : "Žádné otevřené úkoly. Pěkná práce."}</Empty> : (
            <ul className="divide-y divide-line">
              {rows.map((t) => {
                const late = !t.doneAt && t.dueAt && t.dueAt < now;
                const ctx = t.propertyId
                  ? { href: `/admin/nabidky/${t.propertyId}`, label: `${t.propertyRef} · ${t.propertyTitle}` }
                  : t.contactId
                    ? { href: `/admin/kontakty/${t.contactId}`, label: t.contactCompany ?? `${t.contactFirst ?? ""} ${t.contactLast ?? ""}` }
                    : t.dealId ? { href: `/admin/obchody/${t.dealId}`, label: "obchod" } : null;
                return (
                  <li key={t.id} className="flex items-start gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <QuickCheck checked={Boolean(t.doneAt)} label={t.title} action={toggleTaskAction.bind(null, t.id)}>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                          {t.dueAt ? <span className={late ? "font-semibold text-[#8a2c0d]" : ""}>{late ? "po termínu · " : "do "}{formatDateTime(t.dueAt)}</span> : <span>bez termínu</span>}
                          {t.priority === "high" ? <Pill tone="red">vysoká priorita</Pill> : t.priority === "low" ? <span>nízká priorita</span> : null}
                          {scope !== "moje" ? <span>· {t.assigneeFirst} {t.assigneeLast}</span> : null}
                        </span>
                      </QuickCheck>
                      {ctx ? <Link href={ctx.href} className="ml-7 mt-1 block text-xs text-primary hover:underline">{ctx.label}</Link> : null}
                    </div>
                    {t.createdBy === user.id || user.role === "admin" ? (
                      <ActionButton action={deleteTaskAction.bind(null, t.id)} variant="ghost" confirm="Smazat úkol?" className="!px-2 !py-1 text-xs">Smazat</ActionButton>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <aside>
          <Panel title="Nový úkol">
            <ActionForm action={createTaskAction} submitLabel="Založit úkol" resetOnSuccess labels={{ title: "Co udělat" }}>
              <Field label="Co udělat"><input name="title" required minLength={3} className={inputClass} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Termín"><input type="date" name="date" defaultValue={tomorrow} className={inputClass} /></Field>
                <Field label="Čas"><input type="time" name="time" defaultValue="17:00" className={inputClass} /></Field>
              </div>
              <Field label="Priorita">
                <select name="priority" defaultValue="normal" className={inputClass}>
                  {Object.entries(priorityLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </Field>
              <Field label="Pro koho">
                <select name="assigneeId" defaultValue={user.id} className={inputClass}>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.id === user.id ? "pro mě" : `${u.first} ${u.last}`}</option>)}
                </select>
              </Field>
            </ActionForm>
          </Panel>
        </aside>
      </div>
    </>
  );
}
