import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { Forbidden } from "@/components/admin/forbidden";
import { allowedContractTransitions, fieldLabel, getContract, type ContractView } from "@/server/admin/contracts";
import { contractStatusLabel } from "@/server/admin/contract-labels";
import { availableProviders } from "@/integrations/signature";
import { cancelSignatureAction, contractStatusAction, sendContractAction, simulateSignatureAction, updateContractAction } from "../actions";
import { ActionForm } from "@/components/admin/action-form";
import { ActionButton } from "@/components/admin/quick-controls";
import { SendForSignature } from "@/components/admin/send-for-signature";
import { MarkdownPreview } from "@/components/admin/markdown-preview";
import { Field, PageHeader, Panel, Pill, inputClass } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";
import { formatDateTime } from "@/lib/time";
import { isDemo } from "@/lib/env";

export const metadata: Metadata = { title: "Smlouva" };

const roleLabel: Record<string, string> = { client: "klient", counterparty: "protistrana", broker: "makléř" };
const providerLabel: Record<string, string> = { mock: "Mock (ukázka, nic neodchází)", digisign: "DigiSign", signi: "Signi" };
const eventLabel: Record<string, string> = { signer_signed: "podepsal(a)", completed: "dokončeno", declined: "odmítnuto", expired: "vypršelo", error: "chyba" };
const transitionLabel: Record<string, string> = { in_review: "Předat ke kontrole", ready: "Schválit – připraveno k podpisu", draft: "Vrátit do konceptu", cancelled: "Zrušit smlouvu" };

function Fields({ v, id }: { v: ContractView; id: string }) {
  const keys = v.keys.filter((k) => k !== "cislo");
  return (
    <ActionForm action={updateContractAction.bind(null, id)} submitLabel="Uložit pole" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((k) => (
          <Field key={k} label={fieldLabel[k] ?? k} error={v.missing.includes(k) ? "Chybí" : undefined}>
            <input name={`f:${k}`} defaultValue={v.data[k] ?? ""} aria-invalid={v.missing.includes(k) || undefined} className={inputClass} />
          </Field>
        ))}
      </div>
    </ActionForm>
  );
}

export default async function ContractDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await getDb();
  let v: ContractView;
  try {
    v = await getContract(db, user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    if (e instanceof ForbiddenError) return <Forbidden message={e.message} />;
    throw e;
  }
  const c = v.contract;
  const pdfHref = `/admin/smlouvy/${id}/pdf`;
  const waiting = c.status === "sent" || c.status === "partially_signed";
  const mockActive = v.requests.some((r) => r.provider === "mock" && (r.status === "sent" || r.status === "partially_signed"));
  const legalWarning = v.template.legalReviewedAt ? undefined : `Šablonu „${v.template.name}“ nezkontroloval advokát. ${isDemo() ? "V demu ji lze odeslat jen přes mock." : "Mimo demo ji nejde odeslat."}`;

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/smlouvy" className="text-primary hover:underline">← Smlouvy</Link></p>
      <PageHeader
        title={`${v.template.name}`}
        eyebrow={<span className="flex items-center gap-2">{c.number} <Pill tone={c.status === "signed" ? "green" : waiting ? "blue" : "neutral"}>{contractStatusLabel[c.status] ?? c.status}</Pill></span>}
        actions={<a href={pdfHref} target="_blank" rel="noreferrer" className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:border-primary">PDF ↗</a>}
      >
        Šablona v{v.template.version}{v.ref ? <> · nabídka <Link className="text-primary hover:underline" href={`/admin/nabidky/${c.propertyId}`}>{v.ref}</Link></> : null}
        {c.dealId ? <> · <Link className="text-primary hover:underline" href={`/admin/obchody/${c.dealId}`}>obchod</Link></> : null}
        {c.validUntil ? ` · platnost do ${formatDate(c.validUntil)}` : ""}
      </PageHeader>

      {legalWarning ? (
        <div role="alert" className="mb-4 rounded-[22px] border-2 border-[#e5a58f] bg-[#fbeee9] px-5 py-4 text-sm text-[#8a2c0d]">
          <strong>Pozor:</strong> {legalWarning}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {v.editable ? (
            <Panel title={`Pole smlouvy${v.missing.length ? ` · chybí ${v.missing.length}` : ""}`}>
              <Fields v={v} id={id} />
            </Panel>
          ) : null}
          <Panel title="Náhled">
            <MarkdownPreview source={v.preview} />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Stav">
            {c.status === "signed" ? <p className="text-sm text-ink">Podepsáno {c.signedAt ? formatDateTime(c.signedAt) : ""}. Podepsané PDF je uložené v dokumentech a už se nemění.</p> : null}
            {c.status === "cancelled" ? <p className="text-sm text-muted">Smlouva je zrušená.</p> : null}
            {waiting ? <p className="text-sm text-ink">Čeká na podpisy ({v.parties.filter((p) => p.signedAt).length}/{v.parties.length}).</p> : null}
            {v.lawMissing.length ? <p className="mb-3 text-sm text-[#8a2c0d]">Zákon vyžaduje vyplnit: {v.lawMissing.map((k) => fieldLabel[k] ?? k).join(", ")}.</p> : null}
            <div className="flex flex-wrap gap-2">
              {allowedContractTransitions(c.status).map((to) => (
                <ActionButton key={to} action={contractStatusAction.bind(null, id, to)} variant={to === "cancelled" ? "danger" : to === "ready" ? "primary" : "secondary"}
                  confirm={to === "cancelled" ? "Opravdu zrušit smlouvu?" : undefined}>{transitionLabel[to] ?? to}</ActionButton>
              ))}
            </div>
            {c.status === "ready" ? (
              <div className="mt-4">
                <SendForSignature
                  signers={v.parties.map((p) => ({ name: p.name, email: p.email ?? null, role: roleLabel[p.role] ?? p.role, order: p.signOrder }))}
                  documentLabel={`${c.number} – ${v.template.name}`}
                  pdfHref={pdfHref}
                  providers={availableProviders().map((code) => ({ code, label: providerLabel[code] ?? code }))}
                  action={sendContractAction.bind(null, id)}
                  warning={legalWarning}
                />
              </div>
            ) : null}
            {waiting ? (
              <div className="mt-4 space-y-2">
                {mockActive ? (
                  <div className="rounded-2xl bg-surface-muted p-3">
                    <p className="mb-2 text-xs text-muted">Mock podpis – simulace odpovědi poskytovatele (webhook):</p>
                    <div className="flex flex-wrap gap-2">
                      <ActionButton action={simulateSignatureAction.bind(null, id, "sign")} variant="primary">Simulovat podpis</ActionButton>
                      <ActionButton action={simulateSignatureAction.bind(null, id, "decline")} variant="danger">Simulovat odmítnutí</ActionButton>
                    </div>
                  </div>
                ) : null}
                <ActionButton action={cancelSignatureAction.bind(null, id)} variant="ghost" confirm="Zrušit rozeslaný podpis?">Zrušit podpis</ActionButton>
              </div>
            ) : null}
          </Panel>

          <Panel title="Podepisující">
            {v.parties.length === 0 ? <p className="text-sm text-muted">Bez stran.</p> : (
              <ol className="space-y-1.5 text-sm">
                {v.parties.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>{p.signOrder}. {p.name} <span className="text-muted">· {roleLabel[p.role] ?? p.role}</span></span>
                    <span className={p.signedAt ? "text-success" : "text-muted"}>{p.signedAt ? `✓ ${formatDate(p.signedAt)}` : "čeká"}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Podpis – historie">
            {v.requests.length === 0 ? <p className="text-sm text-muted">Zatím neodesláno.</p> : (
              <ul className="space-y-2 text-sm">
                {v.requests.map((r) => (
                  <li key={r.id}>
                    <strong>{providerLabel[r.provider] ?? r.provider}</strong> · {r.status}{r.sentAt ? ` · odesláno ${formatDateTime(r.sentAt)}` : ""}
                    {r.lastError ? <span className="block text-xs text-[#8a2c0d]">{r.lastError}</span> : null}
                  </li>
                ))}
                {v.events.map((e) => (
                  <li key={e.id} className="text-xs text-muted">{formatDateTime(e.receivedAt)} · {eventLabel[e.event] ?? e.event}</li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Dokumenty">
            {v.documents.length === 0 ? <p className="text-sm text-muted">Podepsané PDF se sem uloží automaticky.</p> : (
              <ul className="space-y-1.5 text-sm">
                {v.documents.map((d) => <li key={d.id}><a href={`/admin/dokumenty/${d.id}`} className="text-primary hover:underline">{d.name}</a> <span className="text-xs text-muted">· {formatDate(d.createdAt)}</span></li>)}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
