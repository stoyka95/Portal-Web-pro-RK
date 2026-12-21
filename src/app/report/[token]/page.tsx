import { LogoMark } from "@/components/web/logo-mark";
import type { Metadata } from "next";
import { getDb } from "@/server/db/client";
import { ownerReportData, verifyReportToken } from "@/server/reports/owner-report";
import { eventStatusLabel } from "@/server/admin/events";
import { DemoBar } from "@/components/web/demo-bar";
import { PrintButton } from "@/components/web/print-button";
import { DailyColumns, PortalBars } from "@/components/admin/charts";
import { formatCzk, formatDate } from "@/lib/format";
import { formatDateTime } from "@/lib/time";
import { isDemo } from "@/lib/env";

/** Tajný odkaz se nikdy neindexuje a neposílá se dál v Refereru. */
export const metadata: Metadata = {
  title: "Report pro majitele",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

const nf = new Intl.NumberFormat("cs-CZ");
const sourceLabel: Record<string, string> = { web: "vlastní web", sreality: "Sreality", idnes: "iDNES Reality", realitymix: "RealityMIX", phone: "telefon", email: "e-mail", referral: "doporučení" };

function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-line bg-surface p-5 shadow-[0_1px_0_rgba(0,0,0,0.02)] print:break-inside-avoid print:shadow-none ${className}`}>
      {title ? <h2 className="mb-3 font-serif text-lg text-ink">{title}</h2> : null}
      {children}
    </section>
  );
}

function Expired() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="mb-3 font-serif text-3xl">Odkaz už neplatí</h1>
      <p className="text-muted">Platnost odkazu na report vypršela nebo odkaz není úplný. Požádejte prosím svého makléře o nový.</p>
    </main>
  );
}

export default async function OwnerReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payload = verifyReportToken(decodeURIComponent(token));
  const data = payload ? await ownerReportData(await getDb(), { propertyId: payload.p, from: payload.f, to: payload.t }) : null;
  return (
    <>
      {isDemo() ? <DemoBar /> : null}
      {!payload || !data ? <Expired /> : (
        <main className="mx-auto max-w-4xl space-y-4 px-4 py-10 print:py-0">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <LogoMark className="mb-4 h-11 w-auto text-primary" />
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Report pro majitele · {data.property.refCode}</p>
              <h1 className="mt-1 font-serif text-3xl text-ink">{data.property.title}</h1>
              <p className="mt-1 text-muted">{[data.property.district, data.property.city].filter(Boolean).join(", ")} · období {formatDate(payload.f)} – {formatDate(payload.t)}</p>
            </div>
            <PrintButton className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:border-primary hover:text-primary print:hidden" />
          </header>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card><p className="text-sm text-muted">Zobrazení ve výpisech</p><p className="mt-1 font-serif text-3xl tabular-nums">{nf.format(data.totals.views)}</p></Card>
            <Card><p className="text-sm text-muted">Otevření detailu</p><p className="mt-1 font-serif text-3xl tabular-nums">{nf.format(data.totals.detailViews)}</p></Card>
            <Card><p className="text-sm text-muted">Poptávky</p><p className="mt-1 font-serif text-3xl tabular-nums">{nf.format(data.inquiries)}</p></Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Podle portálů"><PortalBars rows={data.portals} /></Card>
            <Card title="Průběh zájmu">
              <DailyColumns rows={data.daily} />
              {data.inquiriesBySource.length ? (
                <p className="mt-3 text-sm text-muted">Poptávky podle zdroje: {data.inquiriesBySource.map((s) => `${sourceLabel[s.source] ?? s.source} ${s.n}`).join(", ")}.</p>
              ) : null}
            </Card>
          </div>

          <Card title={`Prohlídky (${data.viewings.length})`}>
            {data.viewings.length === 0 ? <p className="text-sm text-muted">V tomto období neproběhla žádná prohlídka.</p> : (
              <ul className="divide-y divide-line">
                {data.viewings.map((v, i) => (
                  <li key={i} className="py-2.5 text-sm">
                    <span className="font-medium">{formatDateTime(v.at)}</span>
                    <span className="ml-2 text-muted">{eventStatusLabel[v.status] ?? v.status}</span>
                    {v.feedback ? <p className="mt-0.5 text-ink">„{v.feedback}“</p> : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">Z ochrany soukromí report neobsahuje jména ani kontakty zájemců.</p>
          </Card>

          {payload.r ? (
            <Card title="Doporučení makléře" className="bg-sage/40">
              <p className="whitespace-pre-line text-ink">{payload.r}</p>
            </Card>
          ) : null}

          <footer className="flex flex-wrap justify-between gap-2 pt-2 text-sm text-muted">
            <span>
              {data.property.priceCzk ? `Aktuální cena ${formatCzk(data.property.priceCzk)}` : null}
            </span>
            <span>
              {data.property.brokerFirst ? `Váš makléř: ${data.property.brokerFirst} ${data.property.brokerLast}${data.property.brokerPhone ? `, ${data.property.brokerPhone}` : ""}` : null}
            </span>
          </footer>
          <p className="text-xs text-muted">Odkaz platí do {formatDate(new Date(payload.e).toISOString())}.</p>
        </main>
      )}
    </>
  );
}
