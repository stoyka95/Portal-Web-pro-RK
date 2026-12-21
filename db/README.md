# Databáze

| Soubor | Kde spustit |
|---|---|
| `migrations/0001_core.sql` | každý PostgreSQL 15+ i PGlite |
| `migrations/0003_deal_checklist.sql` | každý PostgreSQL 15+ i PGlite (kontrolní seznam obchodu) |
| `supabase/0002_rls_storage.sql` | jen Supabase (role, RLS, úložiště) |
| `supabase/0004_rls_deal_checklist.sql` | jen Supabase, po 0002 a 0003 |
| `../seed/seed.sql` | po migraci, do prázdné databáze |

Ověřeno: migrace a seed prošly na PostgreSQL 16 a v PGlite 0.6.3. RLS soubor prošel na Postgresu s napodobenými rolemi Supabase (`anon`, `authenticated`, `auth.uid()`); na skutečném Supabase spuštěn nebyl a část pro Storage se při testu přeskočila.

## Lokálně
```bash
createdb rk
psql -d rk -v ON_ERROR_STOP=1 -f db/migrations/0001_core.sql -f db/migrations/0003_deal_checklist.sql -f seed/seed.sql
```

## Supabase (až později)
1. Nový projekt, spustit `0001_core.sql` a `0003_deal_checklist.sql`, pak `0002_rls_storage.sql` a `0004_rls_deal_checklist.sql`.
2. Demo data jen do testovacího projektu.
3. Uživatele založit v Supabase Auth a vyplnit `app_users.auth_user_id`.
4. Fotky nahrát do bucketu `property-media`, cesty v `property_media.path` přepsat.
5. Spustit Security Advisor a projít testy oprávnění.

Anonymní návštěvník nemá právo zápisu. Formuláře z webu zapisuje server se `service_role` klíčem, který se nikdy nesmí dostat do prohlížeče.

## Hlavní vazby
`contacts` (lidé a firmy) ← `properties.owner_contact_id`, `demands`, `inquiries`, `deals`. `properties` → `property_media`, `portal_publications` → `portal_stats_daily`. `deals` → `contracts` → `contract_parties`, `signature_requests` → `signature_events`. `calendar_events` → `event_attendees`.

## Data
Všechno je smyšlené: e-maily na `example.com`, telefony `+420 000 …`, IČO `00000000`, ulice jako „Vzorová“. Souřadnice míří do skutečných čtvrtí, adresy neexistují záměrně. `seed/data/*.json` obsahuje totéž po tabulkách. Data se počítají k dnešku: `node seed/generate.mjs`, pevné datum přes `SEED_TODAY=2026-12-21`.
