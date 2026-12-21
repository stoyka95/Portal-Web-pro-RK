import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { Forbidden } from "@/components/admin/forbidden";
import { DEAL_STAGES, buyerOptions, dealStageLabel, getDeal, type DealStage } from "@/server/admin/deals";
import { eventStatusLabel, eventTypeLabel, type EventType } from "@/server/admin/events";
import { contractStatusLabel } from "@/server/admin/contract-labels";
import { priorityLabel } from "@/server/admin/tasks";
import { checklistAction, moveDealAction, updateDealAction } from "../actions";
import { toggleTaskAction } from "../../ukoly/actions";
import { ActionForm } from "@/components/admin/action-form";
import { QuickCheck, QuickSelect } from "@/components/admin/quick-controls";
import { Field, PageHeader, Panel, Pill, inputClass } from "@/components/admin/ui";
import { formatCzk, formatDate } from "@/lib/format";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Obchod" };

export default async function DealDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await getDb();
  let data: Awaited<ReturnType<typeof getDeal>>;
  try {
    data = await getDeal(db, user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    if (e instanceof ForbiddenError) return <Forbidden message={e.message} />;
    throw e;
  }
  const { deal: d, canWrite, checklist, overdue } = data;
  const buyers = canWrite ? await buyerOptions(db, d.propertyId, d.buyerContactId) : [];
  const done = checklist.filter((c) => c.doneAt).length;

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/obchody" className="text-primary hover:underline">← Obchody</Link></p>
      <PageHeader
        title={d.propertyTitle}
        eyebrow={<span className="flex items-center gap-2">{d.propertyRef} <Pill tone={d.stage === "done" ? "green" : d.stage === "lost" ? "neutral" : "blue"}>{dealStageLabel[d.stage as DealStage] ?? d.stage}</Pill></span>}
      >
        Makléř {d.brokerName ?? "—"} · založeno {formatDate(d.createdAt)}{d.closedAt ? ` · uzavřeno ${formatDate(d.closedAt)}` : ""}
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Panel title={`Kontrolní seznam · ${done}/${checklist.length}`}>
            {overdue.length ? (
              <p className="mb-3 rounded-xl bg-[#f8dcd3] px-3 py-2 text-sm text-[#8a2c0d]">
                Podle fáze už mělo být hotové: {checklist.filter((c) => overdue.includes(c.key)).map((c) => c.label).join(", ")}.
              </p>
            ) : null}
            <ul className="space-y-3">
              {checklist.map((c) => (
                <li key={c.key}>
                  {canWrite ? (
                    <QuickCheck checked={Boolean(c.doneAt)} label={c.label} action={checklistAction.bind(null, id, c.key)}>
                      <span className="block text-xs text-muted">nejpozději ve fázi {dealStageLabel[c.stage]}{c.doneAt ? ` · splněno ${formatDate(c.doneAt)}` : ""}</span>
                    </QuickCheck>
                  ) : (
                    <p className="text-sm">{c.doneAt ? "✓" : "○"} {c.label}</p>
                  )}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Termíny" actions={<Link href={`/admin/kalendar?obchod=${id}`} className="text-sm font-semibold text-primary hover:underline">Kalendář →</Link>}>
            {data.events.length === 0 ? <p className="text-sm text-muted">K obchodu zatím nejsou termíny.</p> : (
              <ul className="divide-y divide-line text-sm">
                {data.events.map((e) => (
                  <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span><strong>{eventTypeLabel[e.type as EventType] ?? e.type}</strong> · {e.title}</span>
                    <span className="text-muted">{formatDateTime(e.startsAt)} · {eventStatusLabel[e.status] ?? e.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Úkoly">
            {data.tasks.length === 0 ? <p className="text-sm text-muted">Žádné úkoly.</p> : (
              <ul className="space-y-2">
                {data.tasks.map((t) => (
                  <li key={t.id}>
                    <QuickCheck checked={Boolean(t.doneAt)} label={t.title} action={toggleTaskAction.bind(null, t.id)}>
                      <span className="block text-xs text-muted">{t.dueAt ? `do ${formatDateTime(t.dueAt)}` : "bez termínu"} · priorita {priorityLabel[t.priority] ?? t.priority}</span>
                    </QuickCheck>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Historie">
            {data.activities.length === 0 ? <p className="text-sm text-muted">Zatím bez záznamů.</p> : (
              <ol className="space-y-2 text-sm">
                {data.activities.map(({ a, first, last }) => (
                  <li key={a.id}><span className="text-muted">{formatDateTime(a.createdAt)} · {first ? `${first} ${last}` : "systém"}:</span> {a.body}</li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <aside className="space-y-4">
          {canWrite ? (
            <Panel title="Fáze">
              <QuickSelect label="Fáze obchodu" value={d.stage} options={DEAL_STAGES.map((s) => [s, dealStageLabel[s]])} action={moveDealAction.bind(null, id)} />
            </Panel>
          ) : null}

          <Panel title="Strany">
            <dl className="space-y-1.5 text-sm">
              <div><dt className="inline text-muted">Prodávající: </dt><dd className="inline">{d.sellerContactId ? <Link className="text-primary hover:underline" href={`/admin/kontakty/${d.sellerContactId}`}>{d.sellerName}</Link> : "—"}</dd></div>
              <div><dt className="inline text-muted">Kupující: </dt><dd className="inline">{d.buyerContactId ? <Link className="text-primary hover:underline" href={`/admin/kontakty/${d.buyerContactId}`}>{d.buyerName}</Link> : "zatím není"}</dd></div>
              <div><dt className="inline text-muted">Nabídka: </dt><dd className="inline"><Link className="text-primary hover:underline" href={`/admin/nabidky/${d.propertyId}`}>{d.propertyRef}</Link></dd></div>
            </dl>
          </Panel>

          {canWrite ? (
            <Panel title="Cena a provize">
              <ActionForm action={updateDealAction.bind(null, id)} submitLabel="Uložit" labels={{ priceAgreedCzk: "Dohodnutá cena", commissionCzk: "Provize", expectedClose: "Plánované uzavření" }}>
                <Field label="Dohodnutá cena (Kč)"><input name="priceAgreedCzk" inputMode="numeric" defaultValue={d.priceAgreedCzk ?? ""} className={inputClass} /></Field>
                <Field label="Provize (Kč)"><input name="commissionCzk" inputMode="numeric" defaultValue={d.commissionCzk ?? ""} className={inputClass} /></Field>
                <Field label="Plánované uzavření"><input type="date" name="expectedClose" defaultValue={d.expectedClose ?? ""} className={inputClass} /></Field>
                <Field label="Kupující" hint="Nabízíme zájemce z poptávek k této nabídce.">
                  <select name="buyerContactId" defaultValue={d.buyerContactId ?? ""} className={inputClass}>
                    <option value="">zatím není</option>
                    {buyers.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                  </select>
                </Field>
              </ActionForm>
            </Panel>
          ) : (
            <Panel title="Cena a provize">
              <p className="text-sm">Cena {d.priceAgreedCzk ? formatCzk(d.priceAgreedCzk) : "—"} · provize {d.commissionCzk ? formatCzk(d.commissionCzk) : "—"}</p>
            </Panel>
          )}

          <Panel title="Smlouvy" actions={canWrite || user.role === "assistant" ? <Link href={`/admin/smlouvy?obchod=${id}`} className="text-sm font-semibold text-primary hover:underline">+ Nová</Link> : null}>
            {data.contracts.length === 0 ? <p className="text-sm text-muted">Žádné smlouvy.</p> : (
              <ul className="space-y-1.5 text-sm">
                {data.contracts.map((c) => (
                  <li key={c.id} className="flex justify-between gap-2">
                    <Link href={`/admin/smlouvy/${c.id}`} className="text-primary hover:underline">{c.number ?? "bez čísla"}</Link>
                    <span className="text-muted">{contractStatusLabel[c.status] ?? c.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
