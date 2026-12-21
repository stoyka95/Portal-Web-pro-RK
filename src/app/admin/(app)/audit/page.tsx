import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { ForbiddenError } from "@/server/auth/types";
import { AUDIT_PAGE, listAudit } from "@/server/admin/settings";
import { Forbidden } from "@/components/admin/forbidden";
import { Empty, PageHeader, Panel, Table, btn, inputBase } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Audit" };

const entityHref: Record<string, string> = {
  properties: "/admin/nabidky/", property: "/admin/nabidky/", contacts: "/admin/kontakty/", deals: "/admin/obchody/", contracts: "/admin/smlouvy/",
  inquiries: "/admin/poptavky/", aml_checks: "/admin/aml/",
};

function diffText(d: unknown): string {
  if (!d || typeof d !== "object") return "";
  return Object.entries(d as Record<string, unknown>)
    .slice(0, 6)
    .map(([k, v]) => {
      if (v && typeof v === "object" && "from" in v && "to" in v) {
        const o = v as { from: unknown; to: unknown };
        return `${k}: ${JSON.stringify(o.from)?.slice(0, 40)} → ${JSON.stringify(o.to)?.slice(0, 40)}`;
      }
      return `${k}: ${JSON.stringify(v)?.slice(0, 60)}`;
    })
    .join(" · ");
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ akce?: string; entita?: string; kdo?: string; od?: string; do?: string; strana?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const date = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/.test(v) ? v : undefined);
  let data;
  try {
    data = await listAudit(await getDb(), user, {
      action: sp.akce?.trim().slice(0, 60) || undefined, entity: sp.entita?.slice(0, 40) || undefined, userId: uuid(sp.kdo),
      from: date(sp.od), to: date(sp.do), page: Number(sp.strana) || 1,
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden message="Audit vidí jen administrátor." />;
    throw e;
  }
  const pages = Math.max(1, Math.ceil(data.total / AUDIT_PAGE));
  const qs = (p: number) => {
    const u = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "strana" && v) as [string, string][]);
    u.set("strana", String(p));
    return `/admin/audit?${u}`;
  };
  return (
    <>
      <PageHeader title="Audit" eyebrow="Kdo, co a kdy">Záznamy změn, zobrazení dokladů a AML, exportů a anonymizací. Záznamy nejdou upravit ani smazat z aplikace.</PageHeader>
      <Panel>
        <form className="mb-4 flex flex-wrap items-end gap-2 text-sm" role="search">
          <label className="flex flex-col gap-1"><span className="text-xs text-muted">Akce</span><input name="akce" defaultValue={sp.akce} placeholder="např. aml, gdpr.export" className={inputBase} /></label>
          <label className="flex flex-col gap-1"><span className="text-xs text-muted">Entita</span>
            <select name="entita" defaultValue={sp.entita ?? ""} className={inputBase}>
              <option value="">všechny</option>
              {data.entities.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1"><span className="text-xs text-muted">Uživatel</span>
            <select name="kdo" defaultValue={sp.kdo ?? ""} className={inputBase}>
              <option value="">kdokoli</option>
              {data.users.map((u) => <option key={u.id} value={u.id}>{u.first} {u.last}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1"><span className="text-xs text-muted">Od</span><input type="date" name="od" defaultValue={sp.od} className={inputBase} /></label>
          <label className="flex flex-col gap-1"><span className="text-xs text-muted">Do</span><input type="date" name="do" defaultValue={sp.do} className={inputBase} /></label>
          <button className={btn("secondary")}>Filtrovat</button>
          <span className="ml-auto text-xs text-muted">{data.total} záznamů</span>
        </form>
        {data.rows.length === 0 ? <Empty>Žádné záznamy.</Empty> : (
          <Table head={["Kdy", "Kdo", "Akce", "Záznam", "Detail"]}>
            {data.rows.map(({ a, first, last }) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap text-muted">{formatDateTime(a.createdAt)}</td>
                <td className="whitespace-nowrap">{first ? `${first} ${last}` : "systém"}</td>
                <td><code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">{a.action}</code></td>
                <td className="whitespace-nowrap text-xs">
                  {a.entity}
                  {a.entityId && entityHref[a.entity] ? <Link href={`${entityHref[a.entity]}${a.entityId}`} className="ml-1 text-primary hover:underline">otevřít</Link> : null}
                </td>
                <td className="max-w-md break-words text-xs text-muted">{diffText(a.diff)}</td>
              </tr>
            ))}
          </Table>
        )}
        {pages > 1 ? (
          <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Stránkování">
            {data.page > 1 ? <Link href={qs(data.page - 1)} className="text-primary hover:underline">← Novější</Link> : <span />}
            <span className="text-muted">Strana {data.page} z {pages}</span>
            {data.page < pages ? <Link href={qs(data.page + 1)} className="text-primary hover:underline">Starší →</Link> : <span />}
          </nav>
        ) : null}
      </Panel>
    </>
  );
}
