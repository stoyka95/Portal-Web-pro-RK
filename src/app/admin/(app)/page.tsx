import type { Metadata } from "next";
import Link from "next/link";
import { and, count, eq, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { inquiries, properties } from "@/server/db/generated/schema";
import { inquiryReadWhere } from "@/server/auth/permissions";
import { PageHeader, Panel } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Přehled" };

export default async function Dashboard() {
  const user = await requireUser();
  const db = await getDb();
  const [[newInq], [unassigned], [mine], [preparing]] = await Promise.all([
    db.select({ n: count() }).from(inquiries).where(and(eq(inquiries.status, "new"), inquiryReadWhere(user))),
    db.select({ n: count() }).from(inquiries).where(and(isNull(inquiries.assignedTo), sql`${inquiries.status} not in ('won','lost')`)),
    db.select({ n: count() }).from(properties).where(and(eq(properties.brokerId, user.id), or(eq(properties.status, "published"), eq(properties.status, "reserved")))),
    db.select({ n: count() }).from(properties).where(eq(properties.status, "preparing")),
  ]);
  const tiles = [
    { label: "Nové poptávky", value: newInq?.n ?? 0, href: "/admin/poptavky?stav=new" },
    { label: "Nepřiřazené poptávky", value: unassigned?.n ?? 0, href: "/admin/poptavky?prirazeno=nikdo" },
    { label: "Moje zveřejněné nabídky", value: mine?.n ?? 0, href: "/admin/nabidky?moje=1" },
    { label: "Nabídky v přípravě", value: preparing?.n ?? 0, href: "/admin/nabidky?stav=preparing" },
  ];
  return (
    <>
      <PageHeader title={`Dobrý den, ${user.firstName}`} eyebrow="Přehled" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="rounded-[22px] border border-line bg-surface p-5 transition-colors hover:border-primary">
            <span className="block text-sm text-muted">{t.label}</span>
            <span className="mt-1 block font-serif text-4xl text-ink">{t.value}</span>
          </Link>
        ))}
      </div>
      <Panel className="mt-4" title="Další kroky">
        <p className="text-sm text-muted">Úplný přehled (dnešní prohlídky, úkoly po termínu, smlouvy k podpisu, provize) přibude s obchody a kalendářem.</p>
      </Panel>
    </>
  );
}
