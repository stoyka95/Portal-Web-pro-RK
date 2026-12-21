import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ilike } from "drizzle-orm";
import { properties } from "@/server/db/generated/schema";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { NotFoundError } from "@/server/auth/types";
import { matchesForProperty, newListingsWithMatches } from "@/server/admin/matching";
import { outreachAction } from "./actions";
import { OutreachForm } from "@/components/admin/outreach-form";
import { Empty, PageHeader, Panel, Pill, Table, btn, inputBase } from "@/components/admin/ui";
import { formatDate, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Párování" };

export default async function MatchingPage({ searchParams }: { searchParams: Promise<{ nabidka?: string; kod?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  if (sp.kod && !sp.nabidka) {
    const [hit] = await db.select({ id: properties.id }).from(properties).where(ilike(properties.refCode, sp.kod.trim())).limit(1);
    if (hit) redirect(`/admin/parovani?nabidka=${hit.id}`);
  }

  if (!sp.nabidka) {
    const fresh = await newListingsWithMatches(db, user);
    return (
      <>
        <PageHeader title="Párování" eyebrow="Požadavky zájemců × nabídky">
          Nové nabídky za posledních 14 dní a kolik aktivních požadavků jim odpovídá.
        </PageHeader>
        {sp.kod ? <p className="mb-3 text-sm text-[#8a2c0d]">Nabídku s kódem „{sp.kod}“ jsme nenašli.</p> : null}
        <Panel className="mb-4">
          <form className="flex flex-wrap gap-2">
            <label className="flex-1 text-sm"><span className="sr-only">Kód nabídky</span>
              <input name="kod" defaultValue={sp.kod} placeholder="Kód nabídky, např. DK-1024" className={`${inputBase} w-full`} />
            </label>
            <button className={btn("secondary")}>Otevřít</button>
          </form>
        </Panel>
        {fresh.length === 0 ? <Empty>Za posledních 14 dní nepřibyla žádná zveřejněná nabídka.</Empty> : (
          <Panel>
            <Table head={["Nabídka", "Zveřejněno", "Cena", "Shody"]}>
              {fresh.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/admin/parovani?nabidka=${p.id}`} className="font-semibold text-primary hover:underline">{p.refCode}</Link><span className="block text-xs text-muted">{p.title}</span></td>
                  <td>{p.publishedAt ? formatDate(p.publishedAt) : "—"}</td>
                  <td className="whitespace-nowrap">{formatPrice(p.priceCzk, null, p.offerType)}</td>
                  <td>{p.matches ? <Pill tone="green">{p.matches} zájemců</Pill> : <span className="text-muted">0</span>}</td>
                </tr>
              ))}
            </Table>
          </Panel>
        )}
      </>
    );
  }

  if (!/^[0-9a-f-]{36}$/.test(sp.nabidka)) notFound();
  let data: Awaited<ReturnType<typeof matchesForProperty>>;
  try {
    data = await matchesForProperty(db, user, sp.nabidka);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { property: p, matches } = data;
  const isPublic = p.status === "published" || p.status === "reserved";
  const contactable = matches.filter((m) => m.canContact && !m.alreadySent);

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/parovani" className="text-primary hover:underline">← Párování</Link></p>
      <PageHeader title={p.title} eyebrow={`Párování · ${p.refCode}`}>
        {matches.length} odpovídajících požadavků · {p.city} · {formatPrice(p.priceCzk, null, p.offerType)}
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel>
          {matches.length === 0 ? <Empty>Žádný aktivní požadavek nabídce neodpovídá.</Empty> : (
            <ul className="divide-y divide-line">
              {matches.map((m) => (
                <li key={m.demandId} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/kontakty/${m.contactId}`} className="font-semibold text-primary hover:underline">{m.name}</Link>
                    <span className="text-xs text-muted">{m.score}/6 kritérií</span>
                    {m.alreadySent ? <Pill tone="blue">osloven</Pill> : m.canContact ? <Pill tone="green">souhlas s oslovením</Pill> : <Pill>bez souhlasu</Pill>}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {m.criteria.map((c) => (
                      <li key={c.key} title={c.detail} className={`rounded-full px-2 py-0.5 ${c.ok ? "bg-sage text-primary-deep" : "bg-[#f8dcd3] text-[#8a2c0d]"}`}>
                        {c.ok ? "✓" : "✗"} {c.label}: {c.detail}
                      </li>
                    ))}
                  </ul>
                  {m.note ? <p className="mt-1 text-xs text-muted">{m.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <aside>
          <Panel title="Hromadné oslovení">
            {isPublic ? (
              <OutreachForm candidates={contactable.map((m) => ({ contactId: m.contactId, name: m.name }))} action={outreachAction.bind(null, p.id)} />
            ) : <p className="text-sm text-muted">Oslovit lze až se zveřejněnou nabídkou.</p>}
            <p className="mt-3 text-xs text-muted">Oslovíme jen lidi se souhlasem s marketingem. Každý dostane k nabídce nejvýš jeden e-mail.</p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
