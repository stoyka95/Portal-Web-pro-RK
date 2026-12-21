import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { brokerOptions, listProperties, PROPERTY_STATUSES, statusCounts, statusLabel } from "@/server/admin/properties";
import { formatPrice, formatDate } from "@/lib/format";
import { categoryLabel, offerTypeLabel, type Category, type OfferType } from "@/lib/labels";
import { Empty, LinkButton, PageHeader, Panel, Table, inputClass, btn } from "@/components/admin/ui";
import { PropertyStatusPill } from "@/components/admin/status";

export const metadata: Metadata = { title: "Nabídky" };

type SP = { q?: string; stav?: string; makler?: string; moje?: string; strana?: string };

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const mine = sp.moje === "1";
  const [list, counts, brokers] = await Promise.all([
    listProperties(db, user, { q: sp.q, status: sp.stav, broker: sp.makler, mine, page: Number(sp.strana) || 1 }),
    statusCounts(db),
    brokerOptions(db),
  ]);
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, strana: undefined, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
    const s = p.toString();
    return `/admin/nabidky${s ? `?${s}` : ""}`;
  };
  const pages = Math.ceil(list.total / list.pageSize);
  return (
    <>
      <PageHeader title="Nabídky" eyebrow="Správa nemovitostí" actions={user.role !== "assistant" ? <LinkButton href="/admin/nabidky/nova">+ Nová nabídka</LinkButton> : null}>
        {list.total} {list.total === 1 ? "nabídka" : list.total < 5 ? "nabídky" : "nabídek"} v aktuálním výběru
      </PageHeader>

      <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-1.5">
          {[{ key: "", label: "Aktivní" }, ...PROPERTY_STATUSES.map((s) => ({ key: s, label: statusLabel[s] })), { key: "vse", label: "Vše" }].map((t) => (
            <li key={t.key}>
              <Link href={qs({ stav: t.key || undefined })} aria-current={(sp.stav ?? "") === t.key ? "page" : undefined}
                className="block rounded-full border border-line bg-surface px-3 py-1.5 text-sm aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary">
                {t.label}
                {t.key && t.key !== "vse" ? <span className="ml-1.5 text-xs opacity-70">{counts[t.key as keyof typeof counts] ?? 0}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <Panel>
        <form className="mb-4 flex flex-wrap items-end gap-2" role="search">
          {sp.stav ? <input type="hidden" name="stav" value={sp.stav} /> : null}
          <label className="min-w-48 flex-1 text-sm">
            <span className="sr-only">Hledat</span>
            <input name="q" defaultValue={sp.q} placeholder="Hledat název, kód DK-…, město" className={inputClass} />
          </label>
          <label className="text-sm">
            <span className="sr-only">Makléř</span>
            <select name="makler" defaultValue={sp.makler ?? ""} className={inputClass}>
              <option value="">Všichni makléři</option>
              {brokers.map((b) => <option key={b.id} value={b.id}>{b.first} {b.last}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
            <input type="checkbox" name="moje" value="1" defaultChecked={mine} /> Jen moje
          </label>
          <button className={btn("secondary")}>Filtrovat</button>
        </form>

        {list.rows.length === 0 ? (
          <Empty>Žádná nabídka neodpovídá výběru.</Empty>
        ) : (
          <Table head={["Nabídka", "Stav", "Cena", "Makléř", "Fotky", "Nové poptávky", "Upraveno"]}>
            {list.rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/admin/nabidky/${r.id}`} className="flex items-center gap-3">
                    <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-sand">
                      {r.cover ? <Image src={r.cover} alt="" fill sizes="64px" className="object-cover" /> : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink hover:text-primary">{r.title}</span>
                      <span className="block text-xs text-muted">
                        {r.refCode} · {offerTypeLabel[r.offerType as OfferType]} · {categoryLabel[r.category as Category]} · {r.city}{r.district ? ` – ${r.district}` : ""}
                      </span>
                    </span>
                  </Link>
                </td>
                <td><PropertyStatusPill status={r.status} /></td>
                <td className="whitespace-nowrap">{formatPrice(r.priceCzk, r.priceNote, r.offerType)}</td>
                <td className="whitespace-nowrap">{r.brokerFirst ? `${r.brokerFirst} ${r.brokerLast}` : <span className="text-muted">nepřiřazeno</span>}</td>
                <td className={r.photos < 3 ? "font-semibold text-danger" : ""}>{r.photos}</td>
                <td>{r.newInquiries ? <span className="font-semibold text-accent-strong">{r.newInquiries}</span> : <span className="text-muted">0</span>}</td>
                <td className="whitespace-nowrap text-muted">{formatDate(r.updatedAt)}</td>
              </tr>
            ))}
          </Table>
        )}

        {pages > 1 ? (
          <nav aria-label="Stránkování" className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted">Strana {list.page} z {pages}</span>
            <span className="flex gap-2">
              {list.page > 1 ? <LinkButton variant="secondary" href={qs({ strana: String(list.page - 1) })}>← Předchozí</LinkButton> : null}
              {list.page < pages ? <LinkButton variant="secondary" href={qs({ strana: String(list.page + 1) })}>Další →</LinkButton> : null}
            </span>
          </nav>
        ) : null}
      </Panel>
    </>
  );
}
