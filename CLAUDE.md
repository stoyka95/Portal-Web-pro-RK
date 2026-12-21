# Web a admin realitní kanceláře

Ukázkový produkt SEMAKOD pro jednu smyšlenou RK: veřejný web + administrace. UI česky, na webu vykání.

## Stack
- Next.js (App Router) + React + TypeScript (strict). Žádný jiný jazyk kromě SQL migrací.
- Tailwind CSS 4, Zod pro validaci, Drizzle ORM, MapLibre GL.
- PostgreSQL. Lokálně bez instalace přes PGlite, s `DATABASE_URL` proti běžnému Postgresu. Supabase až později.
- Aktuální verze si ověř při zakládání projektu (21. 12. 2026: next 16.5, react 19.3, tailwindcss 4.3, drizzle-orm 0.45).
- `create-next-app` neprojde v neprázdné složce: založ projekt vedle a soubory sluč, nic z balíčku nepřepiš.

## Pravidla
- Zdroj pravdy o schématu jsou SQL soubory v `db/`. Drizzle schéma generuj z databáze, neudržuj dvě pravdy.
- Na cloud ani cizí služby (Supabase, Vercel, Sreality, DigiSign, Signi, e-mail) se nenapojuj a nic tam neměň bez mého výslovného souhlasu.
- Každá integrace je za rozhraním a má mock. Bez klíčů musí celá aplikace fungovat.
- Oprávnění se kontrolují na serveru u každé akce, ne jen skrytím tlačítka.
- Veřejné stránky a API nikdy nevrací ulici, číslo domu, přesné souřadnice, majitele ani interní poznámky.
- Tajné klíče jen v `.env.local`, do gitu patří `.env.example`.
- `DEMO_MODE=true`: `noindex`, pruh „DEMO – smyšlená kancelář a nabídky“, žádné skutečné e-maily ani podpisy.
- Žádné `any`, komponenty serverové, klientské jen kde je potřeba interakce.
- Před „hotovo“ spusť typecheck, lint, testy a build a projdi stránky v prohlížeči.

<!-- ask-before-build -->
## Ptej se před stavbou

- Před tvorbou nové funkce, obrazovky, redesignu, automatizace nebo změnou DB schématu ověř, že je jasný stack, design, rozsah a datové napojení.
- Co není jasné ze zadání ani z kódu, se zeptej přes AskUserQuestion: max 4 otázky na kolo, 2–4 konkrétní varianty, doporučenou dej první.
- U designu nabídni varianty s náhledem. Nehadej styl.
- U drobných oprav a jasných úloh se neptéj. Když uživatel řekne „rozhodni sám“, zvol výchozí volby a vypiš je.
- Po odpovědích shrň krátký brief a drž se ho. Nové zásadní rozhodnutí během práce se zeptej stejně.
<!-- /ask-before-build -->
