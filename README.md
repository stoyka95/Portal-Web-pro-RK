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

## Příkazy

| Příkaz | Co dělá |
|---|---|
| `npm run db:reset` | smaže a znovu vytvoří databázi z `db/` a `seed/` |
| `npm run db:pull` | vygeneruje Drizzle schéma z databáze (`src/server/db/generated`) |
| `npm run seed` | přepočítá smyšlená data k dnešku (`seed/generate.mjs`) |
| `npm run typecheck`, `lint`, `test`, `build` | kontroly před „hotovo“ |

## Struktura

```
src/app/(web)/      veřejný web
src/server/         databáze, veřejné dotazy (allow-list sloupců)
src/components/web/ komponenty webu
src/design/         tokeny (barvy, písma, zaoblení)
db/ seed/ scripts/ templates/ public/
```

## Demo na Vercelu

Bez `DATABASE_URL` běží databáze v paměti naplněná seedem: veřejné stránky fungují,
změny z administrace se ale neuloží. Fotky se stahují při buildu (`npm run vercel-build`).
