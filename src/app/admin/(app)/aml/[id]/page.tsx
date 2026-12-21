import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { amlDocLabel, amlRiskLabel, getAmlCheck } from "@/server/admin/aml";
import { Forbidden } from "@/components/admin/forbidden";
import { PageHeader, Panel } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "AML kontrola", referrer: "no-referrer" };

export default async function AmlDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let a;
  try {
    a = await getAmlCheck(await getDb(), user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    if (e instanceof ForbiddenError) return <Forbidden message={e.message} />;
    throw e;
  }
  const rows: [string, React.ReactNode][] = [
    ["Klient", <Link key="c" href={`/admin/kontakty/${a.contactId}`} className="text-primary hover:underline">{a.contact}</Link>],
    ["Doklad", amlDocLabel[a.idDocType] ?? a.idDocType],
    ["Číslo dokladu", <span key="n" className="font-mono">{a.idDocNumber}</span>],
    ["Platnost dokladu", a.idDocValidUntil ? formatDate(a.idDocValidUntil) : "neuvedena"],
    ["Politicky exponovaná osoba", a.isPep ? "ano" : "ne"],
    ["Sankční seznamy", a.sanctionsCheckedAt ? `ověřeno ${formatDateTime(a.sanctionsCheckedAt)}` : "neověřeno"],
    ["Riziko", amlRiskLabel[a.risk] ?? a.risk],
    ["Obchod", a.dealId ? <Link key="d" href={`/admin/obchody/${a.dealId}`} className="text-primary hover:underline">otevřít</Link> : "—"],
    ["Provedl(a)", `${a.by ?? "—"}, ${formatDateTime(a.performedAt)}`],
    ["Uchovat do", formatDate(a.retainUntil)],
  ];
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/aml" className="text-primary hover:underline">← AML</Link></p>
      <PageHeader title={`AML kontrola – ${a.contact}`} eyebrow="Důvěrné">Toto zobrazení bylo zapsáno do auditu.</PageHeader>
      <Panel className="max-w-2xl">
        <dl className="divide-y divide-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[200px_1fr] gap-3 py-2"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </Panel>
    </>
  );
}
