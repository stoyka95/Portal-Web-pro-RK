import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { dealOptions, listContracts, listTemplates } from "@/server/admin/contracts";
import { CONTRACT_STATUSES, contractStatusLabel } from "@/server/admin/contract-labels";
import { createContractAction } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, Field, PageHeader, Panel, Pill, Table, btn, inputBase, inputClass, type Tone } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Smlouvy" };

const tone = (s: string): Tone => (s === "signed" ? "green" : s === "sent" || s === "partially_signed" ? "blue" : s === "declined" || s === "expired" ? "red" : s === "ready" ? "amber" : "neutral");

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ q?: string; stav?: string; obchod?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const [rows, templates, dealsList] = await Promise.all([listContracts(db, user, { q: sp.q, status: sp.stav }), listTemplates(db), dealOptions(db, user)]);
  return (
    <>
      <PageHeader title="Smlouvy" eyebrow="Šablony, podpis, archiv">
        {rows.length} smluv ve výběru · šablony jsou vzory pro ukázku a bez kontroly advokátem se nepoužívají
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel>
          <form className="mb-4 flex flex-wrap gap-2" role="search">
            <label className="min-w-48 flex-1 text-sm"><span className="sr-only">Hledat</span>
              <input name="q" defaultValue={sp.q} placeholder="Číslo S-…, kód DK-…, název" className={`${inputBase} w-full`} />
            </label>
            <label className="text-sm"><span className="sr-only">Stav</span>
              <select name="stav" defaultValue={sp.stav ?? ""} className={inputBase}>
                <option value="">všechny stavy</option>
                {CONTRACT_STATUSES.map((s) => <option key={s} value={s}>{contractStatusLabel[s]}</option>)}
              </select>
            </label>
            <button className={btn("secondary")}>Filtrovat</button>
          </form>
          {rows.length === 0 ? <Empty>Žádné smlouvy.</Empty> : (
            <Table head={["Číslo", "Šablona", "Nabídka", "Stav", "Platnost", "Založeno"]}>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/smlouvy/${c.id}`} className="font-semibold text-primary hover:underline">{c.number}</Link></td>
                  <td>{c.template}{c.legalReviewedAt ? null : <span className="block text-xs text-[#8a2c0d]">bez právní kontroly</span>}</td>
                  <td>{c.ref ? <Link href={`/admin/nabidky/${c.propertyId}`} className="hover:underline">{c.ref}</Link> : "—"}</td>
                  <td><Pill tone={tone(c.status)}>{contractStatusLabel[c.status] ?? c.status}</Pill></td>
                  <td className="whitespace-nowrap">{c.validUntil ? formatDate(c.validUntil) : "—"}</td>
                  <td className="whitespace-nowrap">{formatDate(c.createdAt)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <aside>
          <Panel title="Nová smlouva">
            <ActionForm action={createContractAction} submitLabel="Založit a předvyplnit" pendingLabel="Zakládám…" labels={{ templateId: "Šablona", dealId: "Obchod" }}>
              <Field label="Šablona">
                <select name="templateId" className={inputClass} defaultValue="">
                  <option value="" disabled>vyberte</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.name} (v{t.version}){t.legalReviewedAt ? "" : " – neschváleno"}</option>)}
                </select>
              </Field>
              <Field label="Obchod" hint="Pole se předvyplní z obchodu, nabídky a kontaktů.">
                <select name="dealId" className={inputClass} defaultValue={sp.obchod ?? ""}>
                  <option value="" disabled>vyberte</option>
                  {dealsList.map((d) => <option key={d.id} value={d.id}>{d.ref} · {d.title}</option>)}
                </select>
              </Field>
            </ActionForm>
          </Panel>
        </aside>
      </div>
    </>
  );
}
