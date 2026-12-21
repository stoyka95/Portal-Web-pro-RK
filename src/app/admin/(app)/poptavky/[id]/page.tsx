import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { Forbidden } from "@/components/admin/forbidden";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { isStaffAll } from "@/server/auth/permissions";
import { assigneeOptions, getInquiry, INQUIRY_STATUSES, inquiryKindLabel, inquiryStatusLabel, REPLY_TEMPLATES, sourceLabel } from "@/server/admin/inquiries";
import { contactName } from "@/server/admin/contacts";
import { assignInquiryAction, replyInquiryAction, taskInquiryAction, viewingInquiryAction } from "../actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReplyForm } from "@/components/admin/reply-form";
import { MoveSelect } from "@/components/admin/move-select";
import { InquiryStatusPill, waitingFor } from "@/components/admin/status";
import { Field, PageHeader, Panel, inputClass } from "@/components/admin/ui";
import { formatDateTime, pragueToday } from "@/lib/time";

export const metadata: Metadata = { title: "Poptávka" };

export default async function InquiryDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await getDb();
  let data: Awaited<ReturnType<typeof getInquiry>>;
  try {
    data = await getInquiry(db, user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    if (e instanceof ForbiddenError) {
      return <Forbidden message={e.message} />;
    }
    throw e;
  }
  const { i, contact, property } = data;
  const canWrite = isStaffAll(user) || i.assignedTo === null || i.assignedTo === user.id;
  const users = await assigneeOptions(db);
  const name = contactName(contact);
  const [y, m, d] = pragueToday();
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/poptavky" className="text-primary hover:underline">← Poptávky</Link></p>
      <PageHeader title={name} eyebrow={<span className="flex items-center gap-2">{inquiryKindLabel[i.kind] ?? i.kind} <InquiryStatusPill status={i.status} /></span>}>
        {sourceLabel[i.source] ?? i.source} · přijato {formatDateTime(i.createdAt)}
        {i.firstResponseAt ? ` · první odpověď ${formatDateTime(i.firstResponseAt)}` : i.status === "new" ? ` · čeká ${waitingFor(i.createdAt)}` : ""}
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel title="Zpráva">
            <p className="whitespace-pre-line text-sm text-ink">{i.message ?? "Bez zprávy."}</p>
            {property ? (
              <p className="mt-3 text-sm">Nabídka: <Link href={`/admin/nabidky/${property.id}`} className="font-semibold text-primary hover:underline">{property.refCode} · {property.title}</Link></p>
            ) : null}
          </Panel>

          {canWrite ? (
            <Panel title="Odpovědět e-mailem">
              {contact.email && !contact.anonymizedAt ? (
                <ReplyForm action={replyInquiryAction.bind(null, id)} templates={REPLY_TEMPLATES.map((t) => ({ ...t }))} defaultSubject={property ? `Re: ${property.title}` : "Re: Vaše poptávka"} />
              ) : <p className="text-sm text-muted">Kontakt nemá e-mail – zavolejte a hovor zapište do kontaktu.</p>}
            </Panel>
          ) : null}
        </div>

        <aside className="space-y-4">
          <Panel title="Zájemce">
            <dl className="space-y-1.5 text-sm">
              <div><dt className="inline text-muted">E-mail: </dt><dd className="inline">{contact.email ?? "—"}</dd></div>
              <div><dt className="inline text-muted">Telefon: </dt><dd className="inline">{contact.phone ? <a className="text-primary" href={`tel:${contact.phone.replace(/\s/g, "")}`}>{contact.phone}</a> : "—"}</dd></div>
              <div><dt className="inline text-muted">Marketing: </dt><dd className="inline">{contact.marketingConsentAt ? "souhlas" : "bez souhlasu"}</dd></div>
            </dl>
            <Link href={`/admin/kontakty/${contact.id}`} className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">Karta kontaktu a historie →</Link>
          </Panel>

          {canWrite ? (
            <>
              <Panel title="Stav a přiřazení">
                <MoveSelect id={id} status={i.status} options={INQUIRY_STATUSES.map((s) => [s, inquiryStatusLabel[s]])} />
                <ActionForm action={assignInquiryAction.bind(null, id)} className="mt-3 flex items-end gap-2" submitLabel="Uložit">
                  <Field label="Přiřazeno" className="flex-1">
                    <select name="assignedTo" defaultValue={i.assignedTo ?? ""} className={inputClass}>
                      <option value="">nepřiřazeno</option>
                      {(isStaffAll(user) ? users : users.filter((u) => u.id === user.id)).map((u) => <option key={u.id} value={u.id}>{u.first} {u.last}</option>)}
                    </select>
                  </Field>
                </ActionForm>
              </Panel>

              <Panel title="Naplánovat prohlídku">
                <ActionForm action={viewingInquiryAction.bind(null, id)} submitLabel="Zapsat do kalendáře" labels={{ startsAt: "Termín" }}>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Den" className="col-span-3 sm:col-span-1 xl:col-span-3"><input type="date" name="date" defaultValue={tomorrow} className={inputClass} /></Field>
                    <Field label="Čas"><input type="time" name="time" defaultValue="10:00" step={900} className={inputClass} /></Field>
                    <Field label="Délka (min)" className="col-span-2 sm:col-span-1 xl:col-span-2"><input type="number" name="minutes" defaultValue={45} min={15} max={240} step={15} className={inputClass} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" name="allowCollision" /> Povolit i při kolizi v kalendáři</label>
                </ActionForm>
              </Panel>

              <Panel title="Úkol">
                <ActionForm action={taskInquiryAction.bind(null, id)} submitLabel="Založit úkol" labels={{ title: "Název" }} resetOnSuccess>
                  <Field label="Co udělat"><input name="title" defaultValue={`Zavolat: ${name}`} className={inputClass} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Termín"><input type="date" name="date" defaultValue={tomorrow} className={inputClass} /></Field>
                    <Field label="Priorita">
                      <select name="priority" defaultValue="normal" className={inputClass}>
                        <option value="low">nízká</option><option value="normal">běžná</option><option value="high">vysoká</option>
                      </select>
                    </Field>
                  </div>
                </ActionForm>
              </Panel>
            </>
          ) : (
            <Panel><p className="text-sm text-muted">Poptávku má přiřazenou jiný makléř.</p></Panel>
          )}
        </aside>
      </div>
    </>
  );
}
