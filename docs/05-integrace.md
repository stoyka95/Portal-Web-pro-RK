# 05 – Integrace

Údaje o cizích API jsem ověřil z veřejných zdrojů 21. 12. 2026, nic z toho nebylo vyzkoušeno s přístupy. Před implementací je znovu porovnej s aktuální dokumentací poskytovatele.

```ts
interface SignatureProvider {
  createEnvelope(input: { contractId: string; pdf: Uint8Array; signers: Signer[] }): Promise<{ externalId: string }>;
  send(externalId: string): Promise<void>;
  getStatus(externalId: string): Promise<SignatureStatus>;
  cancel(externalId: string): Promise<void>;
  downloadSigned(externalId: string): Promise<Uint8Array>;
  parseWebhook(request: Request): Promise<SignatureEvent[]>;
}

interface PortalProvider {
  publish(listing: ListingExport): Promise<{ externalId: string; url?: string }>;
  update(externalId: string, listing: ListingExport): Promise<void>;
  withdraw(externalId: string): Promise<void>;
  fetchStats(externalId: string, from: string, to: string): Promise<DailyStat[]>;
  fetchInquiries(since: string): Promise<PortalInquiry[]>;
}
```

Obecně: odchozí volání přes frontu s opakováním a idempotencí; webhook se ověří, uloží do `signature_events` (unikátní klíč) a teprve pak zpracuje; chyby jsou vidět v adminu; mock umí simulovat i selhání.

## Sreality
- Importní rozhraní (dokument „Importní rozhraní Sreality“ na o-seznam.cz, verze 3.0.0): XML-RPC na `https://import.sreality.cz/RPC2`. Potřebuje `client_id`, heslo a softwarový klíč od Seznamu.
- Relace: `getHash` → `session_id`, které se před každým voláním přepočítává (prvních 48 znaků + `md5(session_id + md5(heslo) + software_key)`). Vyprší po 15 minutách nečinnosti.
- Metody: `addAdvert`, `delAdvert`, `listAdvert`, `topAdvert`, `addPhoto`, `addSeller`, `listStat`, `listDailyStat`, `listInquiry`, `getInquiry` a další.
- `advert_function`: 1 prodej, 2 pronájem, 3 dražba, 4 podíl. `advert_type`: 1 byty, 2 domy, 3 pozemky, 4 komerční, 5 ostatní. Ostatní číselníky opiš z dokumentace, nehádej.
- Fotky: min. 480×360, nejvýš 100 na inzerát, pro zveřejnění aspoň 3; JPEG, GIF, PNG.
- Některá povinná pole schéma zatím nemá (např. typ objektu a počet pokojů u domu, míra nepřesnosti polohy). Doplň je novou migrací `db/migrations/0003_...` v etapě importu.

## DigiSign
- REST API, produkce `https://api.digisign.org`, testovací prostředí `https://api.staging.digisign.org`.
- Token: `POST /api/auth-token` s `accessKey` a `secretKey`. Obálky `/api/envelopes`, soubory `/api/files`, podepsané dokumenty `/api/envelopes/{id}/download`, webhooky.
- Popis API: `https://api.digisign.org/api/docs` – ověř podle něj tvary požadavků.

## Signi
- API na `https://api.signi.com`, hlavička `x-api-key` (klíč na pracovní prostor), např. `POST /api/v2/docs/{uuid}/send`.
- Šablony pracují se seznamem osob a zástupnými místy pro podpisy. Detaily ověř v nápovědě Signi.

## Další portály
Reality.iDNES.cz, RealityMIX, Reality.cz, ČeskéReality, Realingo: zatím jen mock. Jejich importní rozhraní jsem neověřoval. Bezrealitky mezi cíle nepatří (inzerce bez realitek).

## Ostatní
- **Kalendář:** iCal (`.ics`) ve verzi 1, Google Calendar později.
- **E-mail:** zápis do `email_outbox`; Resend později.
- **Mapa:** MapLibre GL, adresa dlaždic a geokodéru v `.env`. Před ostrým provozem vyber poskytovatele podle jeho podmínek; veřejné servery OpenStreetMap nejsou pro velký provoz.
