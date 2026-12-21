import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { dashboardData } from "@/server/admin/dashboard";
import { OPEN_STAGES, dealStageLabel } from "@/server/admin/deals";
import { contractStatusLabel } from "@/server/admin/contract-labels";
import { eventTypeLabel, type EventType } from "@/server/admin/events";
import { inquiryKindLabel } from "@/server/admin/inquiries";
import { waitingFor } from "@/components/admin/status";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { formatCzk, formatDate } from "@/lib/format";
import { formatDateTime, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Přehled" };

function List<T>({ items, empty, children }: { items: T[]; empty: string; children: (item: T) => ReactNode }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return <ul className="divide-y divide-line text-sm">{items.map(children)}</ul>;
}

const more = (href: string, label = "Vše →") => <Link href={href} className="text-sm font-semibold text-primary hover:underline">{label}</Link>;

export default async function Dashboard() {
  const user = await requireUser();
  const db = await getDb();
  const d = await dashboardData(db, user);
  const stageCount = new Map(d.stages.map((s) => [s.stage, s.n]));
  const openDeals = d.stages.reduce((a, s) => a + s.n, 0);
  const maxStage = Math.max(1, ...d.stages.map((s) => s.n));
  const tiles = [
    { label: "Nové poptávky", value: String(d.newCount), href: "/admin/poptavky?stav=new", hint: d.median === null ? "medián odpovědi —" : `medián první odpovědi ${d.median < 120 ? `${Math.round(d.median)} min` : `${Math.round(d.median / 60)} h`}` },
    { label: "Dnešní termíny", value: String(d.todayEvents.length), href: "/admin/kalendar?pohled=den", hint: "prohlídky, podpisy, předání" },
    { label: "Otevřené obchody", value: String(openDeals), href: "/admin/obchody", hint: `očekávaná provize ${formatCzk(d.money.expected)}` },
    { label: "Letos vybráno", value: formatCzk(d.money.collected), href: "/admin/obchody?pohled=tabulka&faze=done", hint: "provize z dokončených obchodů" },
  ];

  return (
    <>
      <PageHeader title={`Dobrý den, ${user.firstName}`} eyebrow="Přehled" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="rounded-[22px] border border-line bg-surface p-5 transition-colors hover:border-primary">
            <span className="block text-sm text-muted">{t.label}</span>
            <span className="mt-1 block font-serif text-3xl text-ink">{t.value}</span>
            <span className="mt-1 block text-xs text-muted">{t.hint}</span>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Čekající poptávky" actions={more("/admin/poptavky?stav=new")}>
          <List items={d.newInquiries} empty="Žádná nová poptávka nečeká.">
            {(i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/admin/poptavky/${i.id}`} className="min-w-0 truncate text-primary hover:underline">
                  {i.companyName ?? `${i.firstName ?? ""} ${i.lastName ?? ""}`}<span className="text-muted"> · {i.ref ?? inquiryKindLabel[i.kind] ?? i.kind}</span>
                </Link>
                <Pill tone={d.now - new Date(i.createdAt).getTime() > 4 * 3_600_000 ? "red" : "amber"}>čeká {waitingFor(i.createdAt, d.now)}</Pill>
              </li>
            )}
          </List>
        </Panel>

        <Panel title="Dnes v kalendáři" actions={more("/admin/kalendar?pohled=den")}>
          <List items={d.todayEvents} empty="Dnes nemáte žádný termín.">
            {(e) => (
              <li key={e.id} className="flex justify-between gap-2 py-2">
                <Link href={`/admin/kalendar?pohled=den&udalost=${e.id}`} className="min-w-0 truncate text-primary hover:underline">{formatTime(e.startsAt)} {e.title}</Link>
                <span className="shrink-0 text-xs text-muted">{eventTypeLabel[e.type as EventType] ?? e.type}{e.clash ? " · ⚠ kolize" : ""}</span>
              </li>
            )}
          </List>
        </Panel>

        <Panel title="Úkoly po termínu" actions={more("/admin/ukoly")}>
          <List items={d.overdueTasks} empty="Nic po termínu.">
            {(t) => (
              <li key={t.id} className="flex justify-between gap-2 py-2">
                <span className="min-w-0 truncate">{t.title}</span>
                <span className="shrink-0 text-xs font-semibold text-[#8a2c0d]">{t.dueAt ? formatDateTime(t.dueAt) : ""}</span>
              </li>
            )}
          </List>
        </Panel>

        <Panel title="Smlouvy čekající na podpis">
          <List items={d.toSign} empty="Žádná smlouva nečeká na podpis.">
            {(c) => (
              <li key={c.id} className="py-2">
                <Link href={`/admin/smlouvy/${c.id}`} className="text-primary hover:underline">{c.number}{c.ref ? <span className="text-muted"> · {c.ref}</span> : null}</Link>
                <span className="block text-xs text-muted">{contractStatusLabel[c.status] ?? c.status} · od {formatDate(c.createdAt)}</span>
              </li>
            )}
          </List>
        </Panel>

        <Panel title="Chyby publikace na portály" actions={<Link href="/admin/publikace?chyby=1&moje=0" className="text-sm font-semibold text-primary hover:underline">Publikace →</Link>}>
          <List items={d.pubErrors} empty="Všechny portály bez chyb.">
            {(p) => (
              <li key={p.id} className="py-2">
                <Link href={`/admin/nabidky/${p.propertyId}?tab=publikace`} className="text-primary hover:underline">{p.ref}</Link> <span className="text-muted">· {p.portal}</span>
                {p.error ? <span className="block text-xs text-[#8a2c0d]">{p.error}</span> : null}
              </li>
            )}
          </List>
        </Panel>

        <Panel title="Brzy vyprší">
          <List items={[
            ...d.expiringExclusive.map((c) => ({ key: `c${c.id}`, href: c.propertyId ? `/admin/nabidky/${c.propertyId}` : `/admin/smlouvy/${c.id}`, label: `Exkluzivita ${c.ref ?? c.number}`, date: c.validUntil })),
            ...d.expiringPenb.map((p) => ({ key: `p${p.id}`, href: `/admin/nabidky/${p.propertyId}`, label: `PENB ${p.ref}`, date: p.validUntil })),
          ]} empty="V příštích 30 dnech nic nevyprší (PENB hlídáme 60 dní dopředu).">
            {(x) => (
              <li key={x.key} className="flex justify-between gap-2 py-2">
                <Link href={x.href} className="text-primary hover:underline">{x.label}</Link>
                <span className="text-xs text-muted">{x.date ? formatDate(x.date) : ""}</span>
              </li>
            )}
          </List>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.2fr]">
        <Panel title="Obchody podle fáze" actions={more("/admin/obchody", "Pipeline →")}>
          <ul className="space-y-2 text-sm">
            {OPEN_STAGES.map((s) => {
              const n = stageCount.get(s) ?? 0;
              return (
                <li key={s}>
                  <Link href={`/admin/obchody?faze=${s}`} className="grid grid-cols-[10rem_1fr_2rem] items-center gap-2 hover:text-primary">
                    <span className="truncate">{dealStageLabel[s]}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-surface-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(n / maxStage) * 100}%` }} /></span>
                    <span className="text-right tabular-nums">{n}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>

        {d.performance ? (
          <Panel title="Výkon makléřů letos">
            <div className="-mx-4 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[480px] text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide text-muted">
                  <th className="py-1.5 pl-4 font-semibold sm:pl-0">Makléř</th><th className="font-semibold">Aktivní nabídky</th><th className="font-semibold">Otevřené obchody</th><th className="font-semibold">Uzavřeno</th><th className="pr-4 text-right font-semibold sm:pr-0">Provize</th>
                </tr></thead>
                <tbody>
                  {d.performance.map((b) => (
                    <tr key={b.id} className="border-t border-line">
                      <td className="py-2 pl-4 sm:pl-0"><Link href={`/admin/obchody?makler=${b.id}`} className="text-primary hover:underline">{b.first} {b.last}</Link></td>
                      <td className="tabular-nums">{b.active}</td><td className="tabular-nums">{b.open}</td><td className="tabular-nums">{b.won}</td>
                      <td className="pr-4 text-right tabular-nums sm:pr-0">{formatCzk(b.commission)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        ) : (
          <Panel title="Moje provize">
            <p className="text-sm">Očekávaná z otevřených obchodů: <strong>{formatCzk(d.money.expected)}</strong></p>
            <p className="mt-1 text-sm">Letos vybraná: <strong>{formatCzk(d.money.collected)}</strong></p>
          </Panel>
        )}
      </div>
    </>
  );
}
