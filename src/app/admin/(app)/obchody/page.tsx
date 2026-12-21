import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { isStaffAll } from "@/server/auth/permissions";
import { brokerOptions } from "@/server/admin/properties";
import { CHECKLIST, DEAL_STAGES, OPEN_STAGES, commissionSummary, dealStageLabel, listDeals, type DealRow, type DealStage } from "@/server/admin/deals";
import { formatCzk, formatDate } from "@/lib/format";
import { Empty, PageHeader, Panel, Pill, Table, btn, inputBase } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Obchody" };

type SP = { q?: string; faze?: string; makler?: string; pohled?: string };

function DealCard({ d }: { d: DealRow }) {
  return (
    <Link href={`/admin/obchody/${d.id}`} className="block rounded-2xl border border-line bg-surface p-3 text-sm transition-colors hover:border-primary">
      <span className="block text-xs text-muted">{d.propertyRef}</span>
      <span className="block font-semibold text-ink">{d.propertyTitle}</span>
      <span className="mt-1 block text-xs text-muted">{d.sellerName ?? "—"}{d.buyerName ? ` → ${d.buyerName}` : ""}</span>
      <span className="mt-2 flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">{d.checklistDone}/{CHECKLIST.length} bodů</span>
        {d.commissionCzk ? <span className="font-semibold text-ink">{formatCzk(d.commissionCzk)}</span> : null}
      </span>
    </Link>
  );
}

export default async function DealsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const table = sp.pohled === "tabulka";
  const [rows, brokers, money] = await Promise.all([
    listDeals(db, user, { q: sp.q, stage: sp.faze, broker: sp.makler, open: !table && !sp.faze }),
    brokerOptions(db),
    commissionSummary(db, user),
  ]);
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
    const s = p.toString();
    return `/admin/obchody${s ? `?${s}` : ""}`;
  };
  const byStage = new Map<string, DealRow[]>();
  for (const r of rows) byStage.set(r.stage, [...(byStage.get(r.stage) ?? []), r]);

  return (
    <>
      <PageHeader title="Obchody" eyebrow="Od nabrání po předání">
        Očekávaná provize z otevřených obchodů <strong className="text-ink">{formatCzk(money.expected)}</strong> · letos vybráno <strong className="text-ink">{formatCzk(money.collected)}</strong>
      </PageHeader>

      <Panel className="mb-4">
        <form className="flex flex-wrap items-end gap-2" role="search">
          {table ? <input type="hidden" name="pohled" value="tabulka" /> : null}
          <label className="min-w-48 flex-1 text-sm"><span className="sr-only">Hledat</span>
            <input name="q" defaultValue={sp.q} placeholder="Nabídka, kód DK-…, příjmení" className={`${inputBase} w-full`} />
          </label>
          <label className="text-sm"><span className="sr-only">Fáze</span>
            <select name="faze" defaultValue={sp.faze ?? ""} className={inputBase}>
              <option value="">{table ? "všechny fáze" : "otevřené"}</option>
              {DEAL_STAGES.map((s) => <option key={s} value={s}>{dealStageLabel[s]}</option>)}
            </select>
          </label>
          {isStaffAll(user) ? (
            <label className="text-sm"><span className="sr-only">Makléř</span>
              <select name="makler" defaultValue={sp.makler ?? ""} className={inputBase}>
                <option value="">všichni makléři</option>
                {brokers.map((b) => <option key={b.id} value={b.id}>{b.first} {b.last}</option>)}
              </select>
            </label>
          ) : null}
          <button className={btn("secondary")}>Filtrovat</button>
          <span className="ml-auto flex gap-1">
            <Link href={qs({ pohled: undefined })} aria-current={!table ? "page" : undefined} className="rounded-full border border-line px-3 py-1.5 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">Pipeline</Link>
            <Link href={qs({ pohled: "tabulka" })} aria-current={table ? "page" : undefined} className="rounded-full border border-line px-3 py-1.5 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">Tabulka</Link>
          </span>
        </form>
      </Panel>

      {rows.length === 0 ? <Empty>Žádné obchody neodpovídají výběru. Obchod založíte z karty nabídky.</Empty> : table ? (
        <Panel>
          <Table head={["Nabídka", "Fáze", "Prodávající → kupující", "Makléř", "Cena", "Provize", "Uzavření"]}>
            {rows.map((d) => (
              <tr key={d.id}>
                <td><Link href={`/admin/obchody/${d.id}`} className="font-semibold text-primary hover:underline">{d.propertyRef}</Link><span className="block text-xs text-muted">{d.propertyTitle}</span></td>
                <td><Pill tone={d.stage === "done" ? "green" : d.stage === "lost" ? "neutral" : "blue"}>{dealStageLabel[d.stage as DealStage] ?? d.stage}</Pill></td>
                <td>{d.sellerName ?? "—"}{d.buyerName ? ` → ${d.buyerName}` : ""}</td>
                <td>{d.brokerName ?? "—"}</td>
                <td className="whitespace-nowrap">{d.priceAgreedCzk ? formatCzk(d.priceAgreedCzk) : "—"}</td>
                <td className="whitespace-nowrap">{d.commissionCzk ? formatCzk(d.commissionCzk) : "—"}</td>
                <td className="whitespace-nowrap">{d.closedAt ? formatDate(d.closedAt) : d.expectedClose ? `plán ${formatDate(d.expectedClose)}` : "—"}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          <div className="flex w-max gap-3">
            {(sp.faze ? [sp.faze] : OPEN_STAGES).map((s) => {
              const list = byStage.get(s) ?? [];
              return (
                <section key={s} aria-label={dealStageLabel[s as DealStage]} className="w-64 shrink-0 rounded-[22px] bg-surface-muted p-2.5">
                  <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold text-ink">
                    {dealStageLabel[s as DealStage] ?? s}<span className="text-xs font-normal text-muted">{list.length}</span>
                  </h2>
                  <div className="space-y-2">
                    {list.map((d) => <DealCard key={d.id} d={d} />)}
                    {list.length === 0 ? <p className="px-1 py-3 text-xs text-muted">Nic</p> : null}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
