import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { Forbidden } from "@/components/admin/forbidden";
import { ForbiddenError, NotFoundError } from "@/server/auth/types";
import { isStaffAll } from "@/server/auth/permissions";
import { ACTIVITY_TYPES, activityLabel, contactName, getContact, gdprBasisLabel, ownerOptions } from "@/server/admin/contacts";
import { inquiryKindLabel } from "@/server/admin/inquiries";
import { addActivityAction, anonymizeAction, consentAction, updateContactAction } from "../actions";
import { legalHolds } from "@/server/admin/gdpr";
import { ActionButton } from "@/components/admin/quick-controls";
import { ActionForm } from "@/components/admin/action-form";
import { AutosaveForm } from "@/components/admin/autosave-form";
import { CONTACT_LABELS, ContactFields } from "@/components/admin/contact-fields";
import { Select } from "@/components/admin/editor-fields";
import { InquiryStatusPill, PropertyStatusPill } from "@/components/admin/status";
import { Empty, PageHeader, Panel, Pill, btn, inputClass } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/time";
import { formatCzk } from "@/lib/format";

export const metadata: Metadata = { title: "Kontakt" };

const kindIcon: Record<string, string> = {
  call: "☎", email: "✉", note: "✎", sms: "✆", meeting: "◎", status_change: "↻", inquiry: "?", event: "◷", deal: "◆", contract: "§", document: "▤",
};

export default async function ContactDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await getDb();
  let data: Awaited<ReturnType<typeof getContact>>;
  try {
    data = await getContact(db, user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    if (e instanceof ForbiddenError) return <Forbidden message={e.message} />;
    throw e;
  }
  const { contact: c, timeline, owned, demands, inquiries, canWrite, ownerName } = data;
  const anonymized = Boolean(c.anonymizedAt);
  const holds = user.role === "admin" && !anonymized ? await legalHolds(await getDb(), id) : null;
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/kontakty" className="text-primary hover:underline">← Kontakty</Link></p>
      <PageHeader
        title={anonymized ? "Anonymizovaný kontakt" : contactName(c)}
        eyebrow={<span className="flex flex-wrap gap-1.5">{c.kind === "company" ? "Firma" : "Osoba"}{owned.length ? <Pill tone="green">majitel</Pill> : null}{inquiries.length || demands.length ? <Pill tone="amber">zájemce</Pill> : null}</span>}
      >
        {[c.email, c.phone, c.city].filter(Boolean).join(" · ")}
        {ownerName ? ` · vlastník ${ownerName}` : ""}
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <Panel title="Zapsat do historie">
            <ActionForm action={addActivityAction.bind(null, id)} labels={{ body: "Text", type: "Typ" }} submitLabel="Zapsat" resetOnSuccess>
              <div className="flex flex-wrap gap-1.5">
                {ACTIVITY_TYPES.map((t, i) => (
                  <label key={t} className="cursor-pointer rounded-full border border-line px-3 py-1 text-sm has-[:checked]:border-primary has-[:checked]:bg-sage/60">
                    <input type="radio" name="type" value={t} defaultChecked={i === 0} className="sr-only" />
                    {activityLabel[t]}
                  </label>
                ))}
              </div>
              <textarea name="body" rows={3} placeholder="Co jste probrali, na čem jste se domluvili…" className={inputClass} aria-label="Text záznamu" />
            </ActionForm>
          </Panel>

          <Panel title="Časová osa">
            {timeline.length === 0 ? <Empty>Zatím žádná historie.</Empty> : (
              <ol className="relative space-y-3 border-l border-line pl-5">
                {timeline.map((t, i) => (
                  <li key={i} className="relative">
                    <span aria-hidden className="absolute -left-[31px] grid h-6 w-6 place-items-center rounded-full border border-line bg-surface text-xs text-primary">{kindIcon[t.kind] ?? "•"}</span>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      {t.href ? <Link href={t.href} className="text-sm font-semibold text-primary hover:underline">{t.title}</Link> : <span className="text-sm font-semibold text-ink">{t.title}</span>}
                      <span className="text-xs text-muted">{formatDateTime(t.at)}{t.by ? ` · ${t.by}` : ""}</span>
                    </div>
                    {t.body ? <p className="mt-0.5 line-clamp-4 whitespace-pre-line text-sm text-muted">{t.body}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <aside className="space-y-4">
          {!anonymized ? (
            <Panel title="Údaje">
              <AutosaveForm action={updateContactAction.bind(null, id)} labels={CONTACT_LABELS} disabled={!canWrite} delay={1500}>
                <ContactFields c={c} cols={2} />
                {isStaffAll(user) ? (
                  <Select name="ownerUserId" label="Vlastník kontaktu" value={c.ownerUserId} options={(await ownerOptions(db)).map((o) => [o.id, `${o.first} ${o.last}`])} empty="nikdo" />
                ) : null}
              </AutosaveForm>
              {!canWrite ? <p className="mt-2 text-xs text-muted">Kontakt patří jinému makléři – vidíte ho, protože s ním pracujete.</p> : null}
            </Panel>
          ) : null}

          <Panel title="Souhlasy a GDPR">
            <p className="text-sm">Právní základ: <strong>{gdprBasisLabel[c.gdprBasis] ?? c.gdprBasis}</strong></p>
            <p className="mt-1 text-sm">Marketing: {c.marketingConsentAt ? <strong>souhlas od {formatDateTime(c.marketingConsentAt)}</strong> : "bez souhlasu"}</p>
            {canWrite && !anonymized ? (
              <ActionForm action={consentAction.bind(null, id)} className="mt-2">
                <input type="hidden" name="on" value={c.marketingConsentAt ? "0" : "1"} />
                <button type="submit" className={btn("secondary", "px-3 py-1.5 text-xs")}>{c.marketingConsentAt ? "Odvolat souhlas" : "Zaznamenat souhlas (doložený)"}</button>
              </ActionForm>
            ) : null}
            {anonymized ? <p className="mt-2 text-sm text-muted">Anonymizováno {formatDateTime(c.anonymizedAt!)}.{c.note ? ` ${c.note}` : ""}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              {canWrite && !anonymized ? <a href={`/admin/kontakty/${id}/export`} className={btn("secondary", "px-3 py-1.5 text-xs")}>Export údajů (JSON)</a> : null}
              {user.role !== "assistant" && !anonymized ? <Link href={`/admin/aml?kontakt=${id}`} className={btn("secondary", "px-3 py-1.5 text-xs")}>AML kontrola</Link> : null}
              {user.role === "admin" && !anonymized ? (
                <ActionButton action={anonymizeAction.bind(null, id)} variant="danger" className="px-3 py-1.5 text-xs"
                  confirm={`Anonymizovat kontakt? Smažou se kontaktní údaje, poznámky, požadavky a texty komunikace.${holds?.amlUntil || holds?.signedContracts.length ? " Jméno a záznamy potřebné podle zákona zůstanou do konce lhůty." : ""} Akci nejde vrátit.`}>
                  Anonymizovat
                </ActionButton>
              ) : null}
            </div>
            {user.role === "admin" && !anonymized && holds && (holds.amlUntil || holds.signedContracts.length) ? (
              <p className="mt-2 text-xs text-muted">Zákonné uchování: {holds.amlUntil ? `AML do ${holds.amlUntil}` : ""}{holds.amlUntil && holds.signedContracts.length ? ", " : ""}{holds.signedContracts.length ? `podepsané smlouvy ${holds.signedContracts.join(", ")}` : ""}.</p>
            ) : null}
          </Panel>

          {owned.length ? (
            <Panel title="Nabízí">
              <ul className="space-y-2 text-sm">
                {owned.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <Link href={`/admin/nabidky/${p.id}`} className="truncate text-primary hover:underline">{p.refCode} · {p.title}</Link>
                    <PropertyStatusPill status={p.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {demands.length || inquiries.length ? (
            <Panel title="Hledá">
              <ul className="space-y-2 text-sm">
                {demands.map((d) => (
                  <li key={d.id} className="rounded-xl bg-surface-muted px-3 py-2">
                    {d.offerType === "rent" ? "Pronájem" : "Koupě"}: {d.categories.join(", ") || "cokoli"}{d.subtypes.length ? ` (${d.subtypes.join(", ")})` : ""}
                    {d.cities.length ? ` · ${d.cities.join(", ")}` : ""}
                    {d.priceMaxCzk ? ` · do ${formatCzk(Number(d.priceMaxCzk))}` : ""}
                    <span className="block text-xs text-muted">Stav: {d.status}</span>
                  </li>
                ))}
                {inquiries.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2">
                    <Link href={`/admin/poptavky/${i.id}`} className="truncate text-primary hover:underline">{i.propertyTitle ?? inquiryKindLabel[i.kind]}</Link>
                    <InquiryStatusPill status={i.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </aside>
      </div>
    </>
  );
}
