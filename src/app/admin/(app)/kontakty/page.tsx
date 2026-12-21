import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { isStaffAll } from "@/server/auth/permissions";
import { contactName, listContacts } from "@/server/admin/contacts";
import { sourceLabel } from "@/server/admin/inquiries";
import { Empty, LinkButton, PageHeader, Panel, Pill, Table, btn, inputBase } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Kontakty" };

type SP = { q?: string; typ?: string; moje?: string; strana?: string };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const list = await listContacts(await getDb(), user, { q: sp.q, typ: sp.typ, mine: sp.moje === "1", page: Number(sp.strana) || 1 });
  const pages = Math.ceil(list.total / list.pageSize);
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/admin/kontakty${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <PageHeader
        title="Kontakty"
        eyebrow="CRM"
        actions={
          <>
            {isStaffAll(user) ? <LinkButton variant="secondary" href="/admin/kontakty/duplicity">Duplicity</LinkButton> : null}
            <LinkButton href="/admin/kontakty/novy">+ Nový kontakt</LinkButton>
          </>
        }
      >
        {list.total} kontaktů{user.role === "broker" ? " · vaše a ty, se kterými pracujete" : ""}
      </PageHeader>
      <Panel>
        <form className="mb-4 flex flex-wrap items-end gap-2" role="search">
          <input name="q" defaultValue={sp.q} placeholder="Jméno, e-mail, telefon, město…" className={`${inputBase} min-w-48 flex-1`} aria-label="Hledat" />
          <select name="typ" defaultValue={sp.typ ?? ""} className={inputBase} aria-label="Typ">
            <option value="">Všichni</option>
            <option value="majitel">Majitelé</option>
            <option value="zajemce">Zájemci</option>
            <option value="firma">Firmy</option>
          </select>
          <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm"><input type="checkbox" name="moje" value="1" defaultChecked={sp.moje === "1"} /> Jen moje</label>
          <button className={btn("secondary")}>Filtrovat</button>
        </form>
        {list.rows.length === 0 ? <Empty>Nic nenalezeno.</Empty> : (
          <Table head={["Kontakt", "E-mail / telefon", "Role", "Vlastník", "Zdroj", "Založeno"]}>
            {list.rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={`/admin/kontakty/${r.id}`} className="font-semibold text-primary hover:underline">{contactName(r)}</Link>
                  {r.city ? <span className="block text-xs text-muted">{r.city}</span> : null}
                </td>
                <td className="text-xs">{r.email ?? "—"}<br />{r.phone ?? ""}</td>
                <td className="space-x-1">
                  {r.owns ? <Pill tone="green">majitel {r.owns}</Pill> : null}
                  {r.openInquiries ? <Pill tone="amber">poptávky {r.openInquiries}</Pill> : null}
                  {r.marketing ? <Pill tone="blue">marketing</Pill> : null}
                </td>
                <td>{r.ownerFirst ? `${r.ownerFirst} ${r.ownerLast}` : <span className="text-muted">—</span>}</td>
                <td>{sourceLabel[r.source] ?? r.source}</td>
                <td className="whitespace-nowrap text-muted">{formatDate(r.createdAt)}</td>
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
