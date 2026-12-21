import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { DOCUMENT_KINDS, documentKindLabel, listDocuments } from "@/server/admin/documents";
import { uploadDocumentAction } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, Field, PageHeader, Panel, Pill, Table, btn, inputBase, inputClass } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Dokumenty" };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; typ?: string; konci?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const rows = await listDocuments(db, user, { q: sp.q, kind: sp.typ, expiring: sp.konci === "1" });
  return (
    <>
      <PageHeader title="Dokumenty" eyebrow="PENB, výpisy, smlouvy, protokoly">
        Soukromé úložiště – soubory se nikdy nezveřejňují. Otevření kopie dokladu se zapisuje do auditu.
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel>
          <form className="mb-4 flex flex-wrap gap-2" role="search">
            <label className="min-w-48 flex-1 text-sm"><span className="sr-only">Hledat</span>
              <input name="q" defaultValue={sp.q} placeholder="Název, kód DK-…" className={`${inputBase} w-full`} />
            </label>
            <label className="text-sm"><span className="sr-only">Typ</span>
              <select name="typ" defaultValue={sp.typ ?? ""} className={inputBase}>
                <option value="">všechny typy</option>
                {DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{documentKindLabel[k]}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="konci" value="1" defaultChecked={sp.konci === "1"} /> končí do 60 dní</label>
            <button className={btn("secondary")}>Filtrovat</button>
          </form>
          {rows.length === 0 ? <Empty>Žádné dokumenty.</Empty> : (
            <Table head={["Dokument", "Typ", "Vazba", "Platnost", "Nahráno"]}>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td><a href={`/admin/dokumenty/${d.id}`} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{d.name}</a></td>
                  <td>{d.kind === "id_copy" ? <Pill tone="red">{documentKindLabel[d.kind]}</Pill> : documentKindLabel[d.kind] ?? d.kind}</td>
                  <td>
                    {d.ref ? <Link href={`/admin/nabidky/${d.propertyId}`} className="hover:underline">{d.ref}</Link> : null}
                    {d.contactId ? <Link href={`/admin/kontakty/${d.contactId}`} className="block hover:underline">{d.contactCompany ?? `${d.contactFirst ?? ""} ${d.contactLast ?? ""}`}</Link> : null}
                    {d.contractId ? <Link href={`/admin/smlouvy/${d.contractId}`} className="block text-xs text-primary hover:underline">smlouva</Link> : null}
                  </td>
                  <td className="whitespace-nowrap">{d.validUntil ? formatDate(d.validUntil) : "—"}</td>
                  <td className="whitespace-nowrap">{formatDate(d.createdAt)}{d.uploaderFirst ? <span className="block text-xs text-muted">{d.uploaderFirst} {d.uploaderLast}</span> : null}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <aside>
          <Panel title="Nahrát dokument">
            <ActionForm action={uploadDocumentAction} submitLabel="Nahrát" pendingLabel="Nahrávám…" resetOnSuccess labels={{ name: "Název", propertyRef: "Nabídka", kind: "Typ" }}>
              <Field label="Soubor" hint="PDF nebo obrázek, do 15 MB."><input type="file" name="file" required accept="application/pdf,image/jpeg,image/png,image/webp" className="text-sm" /></Field>
              <Field label="Název"><input name="name" required className={inputClass} /></Field>
              <Field label="Typ">
                <select name="kind" defaultValue="penb" className={inputClass}>
                  {DOCUMENT_KINDS.filter((k) => k !== "contract_pdf" && (k !== "id_copy" || user.role !== "assistant")).map((k) => <option key={k} value={k}>{documentKindLabel[k]}</option>)}
                </select>
              </Field>
              <Field label="Nabídka (kód)"><input name="propertyRef" placeholder="DK-1024" required className={inputClass} /></Field>
              <Field label="Platnost do" hint="Např. PENB platí 10 let."><input type="date" name="validUntil" className={inputClass} /></Field>
            </ActionForm>
          </Panel>
        </aside>
      </div>
    </>
  );
}
