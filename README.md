# Dvorek & Klíč Reality – web a administrace (ukázka)

Smyšlená realitní kancelář: veřejný web + administrace. Zadání je v `docs/`, pravidla pro vývoj v `CLAUDE.md`.

## Spuštění bez jediného klíče

```bash
npm install
npm run photos     # stáhne ukázkové fotky (Unsplash) do public/photos
npm run db:reset   # PGlite v .data/pglite: migrace + seed + ukázková PDF ve storage/
npm run dev
```

Proti běžnému PostgreSQL: nastavte `DATABASE_URL` v `.env.local` (vzor `.env.example`).

## Administrace

`/admin` – ukázkové přihlášení (výběr uživatele + společné heslo). Zapnete ho v `.env.local`:

```bash
DEMO_MODE=true
ADMIN_DEMO_PASSWORD=zvolte-heslo
AUTH_SECRET=nahodny-retezec-aspon-16-znaku
```

Bez `ADMIN_DEMO_PASSWORD` je administrace vypnutá. Role: admin, makléř, asistentka; práva
odpovídají `db/supabase/0002_rls_storage.sql` a vynucuje je serverová vrstva (`src/server/auth/permissions.ts`)
u každé akce. Nahrané fotky jdou do `storage/media/` (rozhraní `StorageProvider`).

Obchody (pipeline a kontrolní seznam), kalendář (kolize, zpětná vazba, soukromý iCal odkaz
`/api/kalendar/<token>.ics`), úkoly, párování požadavků s nabídkami a hledání přes Ctrl+K.
Cron s hlavičkou `Authorization: Bearer $CRON_SECRET`: `/api/cron/pripominky` (připomínky úkolů do fronty
e-mailů) a `/api/cron/hlidaci-pes`. E-maily se jen zapisují do `email_outbox`, v demu nic neodchází.

Smlouvy: šablona → předvyplnění z obchodu → kontrola → připraveno → podpis. Podpis jde přes rozhraní
`SignatureProvider` (`src/integrations/signature/`); v této instalaci je jen mock s tlačítky „simulovat
podpis / odmítnutí“, který posílá podepsaný webhook na `/api/podpisy/mock`. Události se ukládají do
`signature_events` s unikátním klíčem, takže opakované doručení nic nezmění. Podepsané PDF se uloží do
dokumentů. PDF se generuje přes `pdf-lib` s písmy DM Sans a Libre Baskerville (`assets/fonts`, licence OFL).

Publikace: u nabídky záložka „Publikace“ (stav na každém portálu, chyba srozumitelně, publikovat /
aktualizovat / stáhnout) a přehled `/admin/publikace` (nabídky × portály, graf zobrazení a poptávek).
Portály jdou přes rozhraní `PortalProvider` (`src/integrations/portals/`), zatím jen mock – na portály
se neposílá ulice, číslo domu ani přesná poloha. Report pro majitele je tajný odkaz `/report/<token>`
(podepsaný HMAC, platnost 1–30 dní, období max. 30 dní, `noindex`), bez jmen a kontaktů zájemců.
Odkaz nejde zneplatnit jednotlivě – jen změnou `REPORT_SECRET` (zneplatní všechny).

AML (`/admin/aml`): jen admin a makléř u svých kontaktů, číslo dokladu je v seznamu skryté a každé
zobrazení detailu jde do auditu. Prahy (prodej v €, nájem v € měsíčně, kurz) a doba uchování jsou
v Nastavení. GDPR u kontaktu: export údajů jako JSON a anonymizace (jen admin); co musí zůstat kvůli
zákonu (AML do konce lhůty, podepsané smlouvy), zůstane s datem. Audit (`/admin/audit`) a Nastavení
(`/admin/nastaveni`: kancelář, AML, pracovní doba, uživatelé a role, pobočky, portály, právní kontrola
šablon) vidí jen administrátor.

## Příkazy

| Příkaz | Co dělá |
|---|---|
| `npm run db:reset` | smaže a znovu vytvoří databázi z `db/` a `seed/` |
| `npm run db:pull` | vygeneruje Drizzle schéma z databáze (`src/server/db/generated`) |
| `npm run seed` | přepočítá smyšlená data k dnešku (`seed/generate.mjs`) |
| `npm run typecheck`, `lint`, `test`, `build` | kontroly před „hotovo“ |

## Struktura

```
src/app/(web)/        veřejný web
src/app/admin/        administrace (přehled, nabídky, poptávky, kontakty, obchody, kalendář, úkoly, párování, smlouvy, dokumenty)
src/server/           databáze, veřejné dotazy (allow-list sloupců)
src/server/auth/      přihlášení (AuthProvider), session, matice oprávnění
src/server/admin/     služby administrace – každá ověřuje oprávnění
src/integrations/     rozhraní cizích služeb a jejich mocky (úložiště, …)
src/components/web/   komponenty webu
src/components/admin/ komponenty administrace
src/design/         tokeny (barvy, písma, zaoblení)
db/ seed/ scripts/ templates/ public/
```

## Demo na Vercelu

Bez `DATABASE_URL` běží databáze v paměti naplněná seedem: veřejné stránky fungují,
změny z administrace vydrží jen do restartu instance (nahrané fotky v `/tmp`).
Fotky se stahují při buildu (`npm run vercel-build`).
