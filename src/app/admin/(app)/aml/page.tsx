import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { ForbiddenError } from "@/server/auth/types";
import { AML_DOC_TYPES, AML_RISKS, amlContactOptions, amlDocLabel, amlRiskLabel, dealsMissingAml, getAmlSettings, listAml } from "@/server/admin/aml";
import { listDeals } from "@/server/admin/deals";
import { contactName } from "@/server/admin/contacts";
import { createAmlAction } from "./actions";
import { ActionForm } from "@/components/admin/action-form";
import { Forbidden } from "@/components/admin/forbidden";
import { Empty, Field, PageHeader, Panel, Pill, Table, btn, inputClass, type Tone } from "@/components/admin/ui";
import { formatCzk, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "AML" };

const riskTone: Record<string, Tone> = { low: "green", medium: "amber", high: "red" };

export default async function AmlPage({ searchParams }: { searchParams: Promise<{ obchod?: string; kontakt?: string; q?: string; riziko?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  let data;
  try {
    data = await Promise.all([listAml(db, user), dealsMissingAml(db, user), amlContactOptions(db, user), getAmlSettings(db), listDeals(db, user, { open: true })]);
  } catch (e) {
    if (e instanceof ForbiddenError) return <Forbidden message={e.message} />;
    throw e;
  }
  const [allRows, missing, contactOpts, cfg, openDeals] = data;
  const q = sp.q?.trim().toLocaleLowerCase("cs") ?? "";
  const rows = allRows.filter((r) => (!q || r.contact.toLocaleLowerCase("cs").includes(q)) && (!sp.riziko || r.risk === sp.riziko || (sp.riziko === "pep" && r.isPep)));
  return (
    <>
      <PageHeader title="AML" eyebrow="Identifikace a kontrola klienta">
        Záznamy podle zákona č. 253/2008 Sb. Čísla dokladů jsou v seznamu skrytá, zobrazení detailu se zapisuje do auditu. Uchovávají se {cfg.retentionYears} let.
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {missing.length ? (
            <Panel title={`Obchody nad prahem bez AML (${missing.length})`}>
              <p className="mb-3 text-sm text-muted">
                Práh {new Intl.NumberFormat("cs-CZ").format(cfg.thresholdEur)} € u prodeje, {new Intl.NumberFormat("cs-CZ").format(cfg.rentMonthlyEur)} € měsíčně u nájmu (kurz {cfg.eurCzk} Kč). Nastavení může změnit administrátor.
              </p>
              <ul className="divide-y divide-line">
                {missing.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <Link href={`/admin/obchody/${d.id}`} className="font-medium text-primary hover:underline">{d.title}</Link>
                    <span className="flex items-center gap-3">
                      <span className="tabular-nums text-muted">{formatCzk(d.price)}{d.offerType === "rent" ? " / měs." : ""}</span>
                      <Link href={`/admin/aml?obchod=${d.id}`} className="text-xs font-semibold text-primary hover:underline">Založit kontrolu</Link>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel title={`Kontroly (${rows.length})`}>
            <form className="mb-4 flex flex-wrap gap-2" role="search">
              <label className="min-w-48 flex-1"><span className="sr-only">Klient</span><input name="q" defaultValue={sp.q} placeholder="Jméno klienta" className={inputClass} /></label>
              <label><span className="sr-only">Riziko</span>
                <select name="riziko" defaultValue={sp.riziko ?? ""} className={inputClass}>
                  <option value="">každé riziko</option>
                  {AML_RISKS.map((r) => <option key={r} value={r}>{amlRiskLabel[r]}</option>)}
                  <option value="pep">jen PEP</option>
                </select>
              </label>
              <button className={btn("secondary")}>Filtrovat</button>
            </form>
            {rows.length === 0 ? <Empty>Žádné AML záznamy, které můžete vidět.</Empty> : (
              <Table head={["Klient", "Doklad", "Riziko", "PEP / sankce", "Provedeno", "Uchovat do"]}>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap"><Link href={`/admin/aml/${r.id}`} className="font-semibold text-primary hover:underline">{r.contact}</Link></td>
                    <td className="whitespace-nowrap">{amlDocLabel[r.docType] ?? r.docType}<span className="block font-mono text-xs text-muted">{r.docMasked}</span></td>
                    <td><Pill tone={riskTone[r.risk] ?? "neutral"}>{amlRiskLabel[r.risk] ?? r.risk}</Pill></td>
                    <td className="whitespace-nowrap text-xs">{r.isPep ? <Pill tone="red">PEP</Pill> : <span className="text-muted">ne</span>} · {r.sanctionsCheckedAt ? <span title={`ověřeno ${formatDate(r.sanctionsCheckedAt)}`}>sankce ✓</span> : <span className="text-danger">sankce neověřeny</span>}</td>
                    <td className="whitespace-nowrap">{formatDate(r.performedAt)}{r.by ? <span className="block text-xs text-muted">{r.by}</span> : null}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(r.retainUntil)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>
        </div>
        <aside>
          <Panel title="Nová kontrola">
            <ActionForm action={createAmlAction} submitLabel="Uložit kontrolu" resetOnSuccess
              labels={{ contactId: "Klient", dealId: "Obchod", idDocType: "Doklad", idDocNumber: "Číslo dokladu", idDocValidUntil: "Platnost dokladu", risk: "Riziko" }}>
              <Field label="Klient" hint={user.role === "broker" ? "Jen vaše kontakty." : undefined}>
                <select name="contactId" required defaultValue={sp.kontakt ?? ""} className={inputClass}>
                  <option value="">vyberte…</option>
                  {contactOpts.map((c) => <option key={c.id} value={c.id}>{contactName(c)}</option>)}
                </select>
              </Field>
              <Field label="Obchod (nepovinné)">
                <select name="dealId" defaultValue={sp.obchod ?? ""} className={inputClass}>
                  <option value="">bez obchodu</option>
                  {openDeals.map((d) => <option key={d.id} value={d.id}>{d.propertyTitle}{d.buyerName ? ` – ${d.buyerName}` : ""}</option>)}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Doklad">
                  <select name="idDocType" className={inputClass}>
                    {AML_DOC_TYPES.map((t) => <option key={t} value={t}>{amlDocLabel[t]}</option>)}
                  </select>
                </Field>
                <Field label="Číslo dokladu"><input name="idDocNumber" required minLength={4} maxLength={40} autoComplete="off" className={inputClass} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Platnost dokladu"><input type="date" name="idDocValidUntil" className={inputClass} /></Field>
                <Field label="Riziko">
                  <select name="risk" className={inputClass}>
                    {AML_RISKS.map((r) => <option key={r} value={r}>{amlRiskLabel[r]}</option>)}
                  </select>
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPep" /> politicky exponovaná osoba</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sanctionsChecked" /> ověřeno v sankčních seznamech</label>
              <p className="text-xs text-muted">Rodné číslo neukládejte. U PEP se riziko zvedne aspoň na střední.</p>
            </ActionForm>
          </Panel>
        </aside>
      </div>
    </>
  );
}
