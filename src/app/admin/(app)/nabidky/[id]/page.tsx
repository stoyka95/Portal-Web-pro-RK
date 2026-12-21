import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { dealStageLabel, listDeals, type DealStage } from "@/server/admin/deals";
import { createDealAction } from "../../obchody/actions";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { NotFoundError } from "@/server/auth/types";
import {
  brokerOptions,
  getPropertyForEdit,
  propertyHistory,
  propertyInquiries,
  publishChecks,
  statusLabel,
  type PropertyStatus,
} from "@/server/admin/properties";
import { calendarEvents } from "@/server/db/generated/schema";
import { and, desc, eq } from "drizzle-orm";
import { savePropertySectionAction, changeStatusAction, ownerReportLinkAction, portalPublishAction } from "../actions";
import { OWN_WEB, dailyViews, publicationRows, publicationStatusLabel, statsByPortal } from "@/server/admin/portals";
import { documentKindLabel, listDocuments } from "@/server/admin/documents";
import { listContracts } from "@/server/admin/contracts";
import { contractStatusLabel } from "@/server/admin/contract-labels";
import { ActionButton } from "@/components/admin/quick-controls";
import { ReportLinkForm } from "@/components/admin/report-link-form";
import { DailyColumns, PortalBars } from "@/components/admin/charts";
import { AutosaveForm } from "@/components/admin/autosave-form";
import { Check, Grid, Select, TextArea, TextInput } from "@/components/admin/editor-fields";
import { PhotoManager } from "@/components/admin/photo-manager";
import { StatusControl } from "@/components/admin/status-control";
import { InquiryStatusPill, PropertyStatusPill } from "@/components/admin/status";
import { Empty, LinkButton, PageHeader, Panel, Pill, Table, Tabs, type Tone } from "@/components/admin/ui";
import { PropertyCard } from "@/components/web/property-card";
import { CONDITIONS, CONSTRUCTIONS, ENERGY, FURNISHED, OWNERSHIPS } from "@/lib/filters";
import {
  categoryLabel,
  conditionLabel,
  constructionLabel,
  furnishedLabel,
  offerTypeLabel,
  ownershipLabel,
  type Category,
  type OfferType,
} from "@/lib/labels";
import { formatCzk, formatDate } from "@/lib/format";
import { formatDateTime, pragueDayOffset } from "@/lib/time";
import { inquiryKindLabel } from "@/server/admin/inquiries";
import { eventStatusLabel, eventTypeLabel, type EventType } from "@/server/admin/events";

export const metadata: Metadata = { title: "Nabídka" };

const FIELD_LABELS: Record<string, string> = {
  title: "Název", offerType: "Typ nabídky", category: "Kategorie", subtype: "Podtyp", summary: "Perex", description: "Popis",
  priceCzk: "Cena", priceNote: "Poznámka k ceně", feesCzk: "Poplatky", depositCzk: "Kauce",
  region: "Kraj", city: "Město", district: "Část obce", street: "Ulice", houseNo: "Číslo domu", zip: "PSČ", lat: "Zeměpisná šířka", lng: "Zeměpisná délka",
  usableArea: "Užitná plocha", plotArea: "Plocha pozemku", floor: "Podlaží", floorsTotal: "Počet podlaží", ownership: "Vlastnictví",
  construction: "Konstrukce", condition: "Stav", energyClass: "Energetická třída", energyNote: "Poznámka k PENB", furnished: "Vybavení",
  petsAllowed: "Domácí zvířata", availableFrom: "K dispozici od", brokerId: "Makléř", ownerContactId: "Majitel", featured: "Doporučená",
};

const TABS = [
  { key: "prehled", label: "Přehled" },
  { key: "fotky", label: "Fotky" },
  { key: "dokumenty", label: "Dokumenty" },
  { key: "publikace", label: "Publikace" },
  { key: "poptavky", label: "Poptávky" },
  { key: "prohlidky", label: "Prohlídky" },
  { key: "smlouvy", label: "Smlouvy" },
  { key: "historie", label: "Historie" },
] as const;

const opts = <T extends string>(values: readonly T[], labels: Record<string, string>): [string, string][] => values.map((v) => [v, labels[v] ?? v]);

export default async function PropertyDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const [{ id }, { tab = "prehled" }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await getDb();
  let data: Awaited<ReturnType<typeof getPropertyForEdit>>;
  try {
    data = await getPropertyForEdit(db, user, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { property: p, media, owner, canEdit, transitions, priceHistory } = data;
  const status = p.status as PropertyStatus;
  const isPublic = status === "published" || status === "reserved";
  const [inquiries, propertyDeals] = await Promise.all([propertyInquiries(db, id), listDeals(db, user, { propertyId: id })]);
  const tabHref = (key: string) => `/admin/nabidky/${id}${key === "prehled" ? "" : `?tab=${key}`}`;
  const photos = media.filter((m) => m.kind === "photo");

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/nabidky" className="text-primary hover:underline">← Nabídky</Link></p>
      <PageHeader
        title={p.title}
        eyebrow={<span className="flex flex-wrap items-center gap-2">{p.refCode} <PropertyStatusPill status={status} /></span>}
        actions={isPublic ? <LinkButton variant="secondary" href={`/nemovitost/${p.slug}`} target="_blank">Zobrazit na webu ↗</LinkButton> : null}
      >
        {offerTypeLabel[p.offerType as OfferType]} · {categoryLabel[p.category as Category]} · {p.city}
        {canEdit ? null : " · jen pro čtení (nabídka jiného makléře)"}
      </PageHeader>

      <Tabs current={tab} items={TABS.map((t) => ({ ...t, href: tabHref(t.key), count: t.key === "fotky" ? media.length : t.key === "poptavky" ? inquiries.length : undefined }))} />

      {tab === "prehled" ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Panel title="Základ">
              <AutosaveForm action={savePropertySectionAction.bind(null, id, "zaklad")} labels={FIELD_LABELS} disabled={!canEdit}>
                <TextInput name="title" label="Název" value={p.title} maxLength={140} />
                <Grid cols={3}>
                  <Select name="offerType" label="Typ nabídky" value={p.offerType} options={Object.entries(offerTypeLabel)} empty={null} />
                  <Select name="category" label="Kategorie" value={p.category} options={Object.entries(categoryLabel)} empty={null} />
                  <TextInput name="subtype" label="Dispozice / podtyp" value={p.subtype} placeholder="2+kk, rodinny, office…" />
                </Grid>
                <TextArea name="summary" label="Perex" value={p.summary} rows={2} maxLength={300} hint="Krátké shrnutí do 300 znaků (výpis, sdílení)." />
                <TextArea name="description" label="Popis" value={p.description} rows={9} maxLength={8000} hint="Aspoň 120 znaků. Odstavce oddělte prázdným řádkem." />
              </AutosaveForm>
            </Panel>

            <Panel title="Cena">
              <AutosaveForm action={savePropertySectionAction.bind(null, id, "cena")} labels={FIELD_LABELS} disabled={!canEdit}>
                <Grid cols={2}>
                  <TextInput name="priceCzk" label={p.offerType === "rent" ? "Nájem za měsíc (Kč)" : "Cena (Kč)"} value={p.priceCzk} inputMode="numeric" />
                  <TextInput name="priceNote" label="Poznámka k ceně" value={p.priceNote} placeholder="např. Cena na dotaz" />
                  <TextInput name="feesCzk" label="Poplatky za měsíc (Kč)" value={p.feesCzk} inputMode="numeric" />
                  <TextInput name="depositCzk" label="Kauce (Kč)" value={p.depositCzk} inputMode="numeric" />
                </Grid>
              </AutosaveForm>
              {priceHistory.length ? (
                <p className="mt-3 text-xs text-muted">Historie ceny: {priceHistory.slice(0, 5).map((h) => `${formatCzk(h.priceCzk)} (${formatDate(h.changedAt)})`).join(" · ")}</p>
              ) : null}
            </Panel>

            <Panel title="Lokalita">
              <AutosaveForm action={savePropertySectionAction.bind(null, id, "lokalita")} labels={FIELD_LABELS} disabled={!canEdit}>
                <Grid cols={3}>
                  <TextInput name="city" label="Město" value={p.city} />
                  <TextInput name="district" label="Část obce" value={p.district} />
                  <TextInput name="region" label="Kraj" value={p.region} />
                  <TextInput name="street" label="Ulice" value={p.street} hint="Neveřejné" />
                  <TextInput name="houseNo" label="Číslo domu" value={p.houseNo} hint="Neveřejné" />
                  <TextInput name="zip" label="PSČ" value={p.zip} />
                  <TextInput name="lat" label="Zeměpisná šířka" value={p.lat} inputMode="decimal" hint="Přesná poloha je neveřejná" />
                  <TextInput name="lng" label="Zeměpisná délka" value={p.lng} inputMode="decimal" />
                </Grid>
                <p className="text-xs text-muted">Na webu se ukazuje jen přibližná poloha posunutá o 120–280 m{p.publicLat ? ` (${p.publicLat}, ${p.publicLng})` : ""}.</p>
              </AutosaveForm>
            </Panel>

            <Panel title="Parametry">
              <AutosaveForm action={savePropertySectionAction.bind(null, id, "parametry")} labels={FIELD_LABELS} disabled={!canEdit}>
                <Grid cols={4}>
                  <TextInput name="usableArea" label="Užitná plocha (m²)" value={p.usableArea} inputMode="numeric" />
                  <TextInput name="plotArea" label="Pozemek (m²)" value={p.plotArea} inputMode="numeric" />
                  <TextInput name="floor" label="Podlaží" value={p.floor} inputMode="numeric" />
                  <TextInput name="floorsTotal" label="Podlaží v domě" value={p.floorsTotal} inputMode="numeric" />
                  <Select name="ownership" label="Vlastnictví" value={p.ownership} options={opts(OWNERSHIPS, ownershipLabel)} />
                  <Select name="construction" label="Konstrukce" value={p.construction} options={opts(CONSTRUCTIONS, constructionLabel)} />
                  <Select name="condition" label="Stav" value={p.condition} options={opts(CONDITIONS, conditionLabel)} />
                  <Select name="furnished" label="Vybavení" value={p.furnished} options={opts(FURNISHED, furnishedLabel)} />
                  <Select name="energyClass" label="Energetická třída" value={p.energyClass} options={ENERGY.map((e) => [e, e])} hint="U budov povinné, bez PENB uveďte G." />
                  <TextInput name="energyNote" label="Poznámka k PENB" value={p.energyNote} className="sm:col-span-1 lg:col-span-1" />
                  <Select name="petsAllowed" label="Domácí zvířata" value={p.petsAllowed === null ? "" : p.petsAllowed ? "yes" : "no"} options={[["yes", "povolena"], ["no", "nepovolena"]]} empty="neuvedeno" />
                  <TextInput name="availableFrom" label="K dispozici od" value={p.availableFrom} type="date" />
                </Grid>
              </AutosaveForm>
            </Panel>

            <Panel title="Vybavení a přiřazení">
              <div className="space-y-5">
                <AutosaveForm action={savePropertySectionAction.bind(null, id, "vybaveni")} labels={FIELD_LABELS} disabled={!canEdit} delay={400}>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <Check name="hasBalcony" label="Balkon" checked={p.hasBalcony} />
                    <Check name="hasTerrace" label="Terasa" checked={p.hasTerrace} />
                    <Check name="hasLoggia" label="Lodžie" checked={p.hasLoggia} />
                    <Check name="hasCellar" label="Sklep" checked={p.hasCellar} />
                    <Check name="hasGarage" label="Garáž" checked={p.hasGarage} />
                    <Check name="hasParking" label="Parkování" checked={p.hasParking} />
                    <Check name="hasElevator" label="Výtah" checked={p.hasElevator} />
                    <Check name="hasGarden" label="Zahrada" checked={p.hasGarden} />
                    <Check name="hasPool" label="Bazén" checked={p.hasPool} />
                  </div>
                </AutosaveForm>
                <AutosaveForm action={savePropertySectionAction.bind(null, id, "prirazeni")} labels={FIELD_LABELS} disabled={!canEdit}>
                  <Grid cols={2}>
                    {user.role === "admin" ? (
                      <Select name="brokerId" label="Makléř" value={p.brokerId} options={(await brokerOptions(db)).map((b) => [b.id, `${b.first} ${b.last}`])} empty="nepřiřazeno" />
                    ) : null}
                    <div className="text-sm">
                      <span className="mb-1 block font-medium text-ink">Majitel</span>
                      {owner ? <Link className="text-primary hover:underline" href={`/admin/kontakty/${owner.id}`}>{owner.name}</Link> : <span className="text-muted">neuveden</span>}
                      <span className="mt-1 block text-xs text-muted">Majitele uvidí jen zaměstnanci, nikdy web.</span>
                    </div>
                  </Grid>
                  <Check name="featured" label="Doporučená nabídka na domovské stránce" checked={p.featured} />
                </AutosaveForm>
              </div>
            </Panel>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
            <Panel title={`Stav: ${statusLabel[status]}`}>
              <StatusControl
                action={changeStatusAction.bind(null, id)}
                status={status}
                transitions={transitions}
                checks={status === "preparing" ? await publishChecks(db, id) : null}
              />
            </Panel>
            <Panel title="Obchody" actions={<Link href={`/admin/parovani?nabidka=${id}`} className="text-sm font-semibold text-primary hover:underline">Párování →</Link>}>
              {propertyDeals.length ? (
                <ul className="mb-3 space-y-1.5 text-sm">
                  {propertyDeals.map((d) => (
                    <li key={d.id} className="flex justify-between gap-2">
                      <Link href={`/admin/obchody/${d.id}`} className="text-primary hover:underline">{d.buyerName ?? "bez kupujícího"}</Link>
                      <span className="text-muted">{dealStageLabel[d.stage as DealStage] ?? d.stage}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mb-3 text-sm text-muted">K nabídce zatím není obchod.</p>}
              {canEdit && user.role !== "assistant" ? (
                <ActionForm action={createDealAction} submitLabel="Založit obchod" pendingLabel="Zakládám…">
                  <input type="hidden" name="propertyId" value={id} />
                </ActionForm>
              ) : null}
            </Panel>
            <Panel title="Náhled jako na webu">
              <div className="pointer-events-none">
                <PropertyCard
                  preview
                  listing={{
                    slug: p.slug, refCode: p.refCode, offerType: p.offerType as OfferType, category: p.category as Category, subtype: p.subtype,
                    status: status === "reserved" ? "reserved" : "published", title: p.title, city: p.city, district: p.district,
                    priceCzk: p.priceCzk, priceNote: p.priceNote, usableArea: p.usableArea, plotArea: p.plotArea, publishedAt: p.publishedAt,
                    isNew: false, isDiscounted: false, previousPriceCzk: null, photos: photos.slice(0, 5).map((m) => ({ src: m.path, alt: m.alt ?? "" })),
                  }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">Náhled se obnoví po uložení. Ulice ani číslo domu se na webu nikdy nezobrazí.</p>
            </Panel>
          </aside>
        </div>
      ) : null}

      {tab === "fotky" ? (
        <Panel title="Fotky a půdorysy">
          <PhotoManager propertyId={id} canEdit={canEdit} initial={media.map((m) => ({ id: m.id, path: m.path, alt: m.alt, isCover: m.isCover, kind: m.kind }))} />
        </Panel>
      ) : null}

      {tab === "poptavky" ? (
        <Panel title="Poptávky k nabídce">
          {inquiries.length === 0 ? <Empty>Zatím žádné poptávky.</Empty> : (
            <Table head={["Zájemce", "Typ", "Stav", "Přijato"]}>
              {inquiries.map((i) => (
                <tr key={i.id}>
                  <td><Link href={`/admin/poptavky/${i.id}`} className="font-semibold text-primary hover:underline">{[i.first, i.last].filter(Boolean).join(" ") || "Bez jména"}</Link></td>
                  <td>{inquiryKindLabel[i.kind] ?? i.kind}</td>
                  <td><InquiryStatusPill status={i.status} /></td>
                  <td className="text-muted">{formatDateTime(i.createdAt)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      ) : null}

      {tab === "prohlidky" ? <ViewingsTab id={id} /> : null}
      {tab === "publikace" ? <PublicationsTab id={id} canEdit={canEdit} isPublic={isPublic} /> : null}
      {tab === "dokumenty" ? <DocumentsTab id={id} /> : null}
      {tab === "smlouvy" ? <ContractsTab id={id} /> : null}
      {tab === "historie" ? <HistoryTab id={id} /> : null}
    </>
  );
}

const pubTone: Record<string, Tone> = { published: "green", error: "red", queued: "amber", withdrawn: "neutral", expired: "amber" };

async function PublicationsTab({ id, canEdit, isPublic }: { id: string; canEdit: boolean; isPublic: boolean }) {
  const db = await getDb();
  const to = pragueDayOffset(-1);
  const from = pragueDayOffset(-30);
  const [rows, stats, daily] = await Promise.all([publicationRows(db, id), statsByPortal(db, from, to, id), dailyViews(db, from, to, id)]);
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Panel title="Kde je inzerát">
          {!isPublic ? <p className="mb-3 rounded-xl bg-[#fdf3dc] px-3 py-2 text-sm text-[#7a5300]">Na portály jde jen zveřejněná nebo rezervovaná nabídka. Stáhnout ji můžete vždy.</p> : null}
          <Table head={["Portál", "Stav", "Poslední synchronizace", "Platnost", ""]}>
            {rows.map(({ portal, publication: pub }) => {
              const own = portal.code === OWN_WEB;
              const status = own ? (isPublic ? "published" : "none") : pub?.status ?? "none";
              return (
                <tr key={portal.id}>
                  <td>
                    <span className="font-semibold">{portal.name}</span>
                    {pub?.externalUrl && status === "published" ? <a href={pub.externalUrl} target="_blank" rel="noreferrer" className="block text-xs text-primary hover:underline">inzerát ↗</a> : null}
                    {own ? <span className="block text-xs text-muted">řídí se stavem nabídky</span> : null}
                  </td>
                  <td>
                    <Pill tone={pubTone[status] ?? "neutral"}>{publicationStatusLabel[status] ?? status}</Pill>
                    {pub?.lastError && status === "error" ? <p className="mt-1 max-w-xs text-xs text-danger">{pub.lastError}</p> : null}
                  </td>
                  <td className="whitespace-nowrap text-muted">{pub?.lastSyncAt ? formatDateTime(pub.lastSyncAt) : "—"}</td>
                  <td className="whitespace-nowrap text-muted">{pub?.expiresAt && status === "published" ? formatDate(pub.expiresAt) : "—"}</td>
                  <td>
                    {canEdit && !own ? (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {status !== "published" ? <ActionButton action={portalPublishAction.bind(null, id, portal.code, "publish")} variant="primary">{status === "error" ? "Zkusit znovu" : "Publikovat"}</ActionButton> : null}
                        {status === "published" ? <ActionButton action={portalPublishAction.bind(null, id, portal.code, "update")}>Aktualizovat</ActionButton> : null}
                        {status === "published" || status === "error" ? <ActionButton action={portalPublishAction.bind(null, id, portal.code, "withdraw")} variant="danger" confirm={`Stáhnout inzerát z portálu ${portal.name}?`}>Stáhnout</ActionButton> : null}
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </Table>
          <p className="mt-3 text-xs text-muted">Portály jsou zatím napojené přes ukázkové rozhraní (mock). Ulice, číslo domu ani přesná poloha se na portály neposílají.</p>
        </Panel>
        <Panel title={`Výkon za ${formatDate(from)} – ${formatDate(to)}`}>
          <div className="grid gap-6 lg:grid-cols-2">
            <PortalBars rows={stats} />
            <DailyColumns rows={daily} />
          </div>
        </Panel>
      </div>
      <aside>
        <Panel title="Report pro majitele">
          <p className="mb-3 text-sm text-muted">Tajný odkaz s omezenou platností: zobrazení, poptávky, prohlídky se zpětnou vazbou a vaše doporučení. Bez jmen a kontaktů zájemců.</p>
          {canEdit ? <ReportLinkForm action={ownerReportLinkAction.bind(null, id)} defaultFrom={from} defaultTo={to} /> : <p className="text-sm text-muted">Report vytváří makléř nabídky.</p>}
        </Panel>
      </aside>
    </div>
  );
}

async function DocumentsTab({ id }: { id: string }) {
  const user = await requireUser();
  const rows = await listDocuments(await getDb(), user, { propertyId: id });
  return (
    <Panel title="Dokumenty k nabídce" actions={<Link href="/admin/dokumenty" className="text-sm font-semibold text-primary hover:underline">Nahrát →</Link>}>
      {rows.length === 0 ? <Empty>K nabídce nejsou dokumenty.</Empty> : (
        <Table head={["Dokument", "Typ", "Platnost", "Nahráno"]}>
          {rows.map((d) => (
            <tr key={d.id}>
              <td><a href={`/admin/dokumenty/${d.id}`} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{d.name}</a></td>
              <td>{documentKindLabel[d.kind] ?? d.kind}</td>
              <td className="whitespace-nowrap">{d.validUntil ? formatDate(d.validUntil) : "—"}</td>
              <td className="whitespace-nowrap text-muted">{formatDate(d.createdAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

async function ContractsTab({ id }: { id: string }) {
  const user = await requireUser();
  const rows = await listContracts(await getDb(), user, { propertyId: id });
  return (
    <Panel title="Smlouvy k nabídce">
      {rows.length === 0 ? <Empty>K nabídce nejsou smlouvy, které můžete vidět.</Empty> : (
        <Table head={["Číslo", "Šablona", "Stav", "Platnost", "Podepsáno"]}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td><Link href={`/admin/smlouvy/${c.id}`} className="font-semibold text-primary hover:underline">{c.number}</Link></td>
              <td>{c.template}</td>
              <td>{contractStatusLabel[c.status] ?? c.status}</td>
              <td className="whitespace-nowrap">{c.validUntil ? formatDate(c.validUntil) : "—"}</td>
              <td className="whitespace-nowrap text-muted">{c.signedAt ? formatDate(c.signedAt) : "—"}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

async function ViewingsTab({ id }: { id: string }) {
  const db = await getDb();
  const rows = await db.select().from(calendarEvents).where(and(eq(calendarEvents.propertyId, id))).orderBy(desc(calendarEvents.startsAt)).limit(100);
  return (
    <Panel title="Prohlídky a události">
      {rows.length === 0 ? <Empty>Žádné naplánované prohlídky.</Empty> : (
        <Table head={["Kdy", "Typ", "Název", "Stav", "Zpětná vazba"]}>
          {rows.map((e) => (
            <tr key={e.id}>
              <td className="whitespace-nowrap">{formatDateTime(e.startsAt)}</td>
              <td>{eventTypeLabel[e.type as EventType] ?? e.type}</td>
              <td>{e.title}</td>
              <td>{eventStatusLabel[e.status] ?? e.status}</td>
              <td className="max-w-xs text-muted">{e.feedback ?? "—"}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

const actionLabel: Record<string, string> = {
  "property.create": "Založení", "property.update": "Úprava", "property.status": "Změna stavu", "property.brokerage_override": "Zveřejnění bez nahrané smlouvy",
  "media.upload": "Nahrání fotek", "media.reorder": "Změna pořadí fotek", "media.cover": "Titulní fotka", "media.delete": "Smazání fotek",
};

async function HistoryTab({ id }: { id: string }) {
  const rows = await propertyHistory(await getDb(), id);
  return (
    <Panel title="Historie změn">
      {rows.length === 0 ? <Empty>Zatím bez záznamů v auditu (data ze seedu).</Empty> : (
        <ol className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="rounded-xl border border-line px-3 py-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{actionLabel[r.action] ?? r.action}</strong>
                <span className="text-xs text-muted">{formatDateTime(r.createdAt)} · {r.first ? `${r.first} ${r.last}` : "systém"}</span>
              </div>
              {r.diff && typeof r.diff === "object" ? (
                <ul className="mt-1 space-y-0.5 text-xs text-muted">
                  {Object.entries(r.diff as Record<string, unknown>).slice(0, 12).map(([k, v]) => (
                    <li key={k}>
                      <span className="font-medium text-ink">{FIELD_LABELS[k] ?? k}</span>:{" "}
                      {v && typeof v === "object" && "from" in v && "to" in v
                        ? `${String((v as { from: unknown }).from ?? "—").slice(0, 60)} → ${String((v as { to: unknown }).to ?? "—").slice(0, 60)}`
                        : String(typeof v === "object" ? JSON.stringify(v) : v).slice(0, 120)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
