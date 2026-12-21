# 01 – Zadání

## Cíl
Jedna aplikace pro realitní kancelář: web, který přivádí poptávky a dobře se hledá ve vyhledávačích, a admin, ve kterém makléř vyřídí zakázku od prvního telefonu po předání klíčů.

## Kdo ji používá
| Role | Co dělá |
|---|---|
| Návštěvník | hledá, ukládá, ptá se, objednává prohlídku, nabízí svou nemovitost |
| Makléř | své nabídky, klienti, obchody, kalendář, smlouvy |
| Asistentka | všechny kontakty, poptávky, kalendář a příprava smluv; bez AML a nastavení |
| Admin | vše včetně uživatelů, šablon, portálů a auditu |

Přesná matice práv odpovídá `db/supabase/0002_rls_storage.sql`. Dokud Supabase není, stejná pravidla vynucuje serverová vrstva aplikace a pokrývají je testy.

## Verze 1
Web s filtry a mapou, detail nabídky, formuláře, rezervace prohlídky, hlídací pes. Admin: dashboard, nabídky, poptávky, kontakty, obchody, kalendář, úkoly, smlouvy s mock podpisem, publikace na portály (mock), dokumenty.

## Později
Supabase (auth, storage, RLS), ostré DigiSign/Signi/Sreality, obousměrný Google kalendář, e-maily přes Resend, fakturace provizí, AI popisy inzerátů, angličtina.

## Mimo rozsah
Platby online, účetnictví, portál pro více kanceláří, mobilní aplikace.

## Struktura
```
src/app/(web)/      veřejný web
src/app/admin/      administrace
src/server/         dotazy, akce, oprávnění
src/integrations/   signature/ portals/ calendar/ email/ storage/
src/design/         tokeny
db/ seed/ scripts/ templates/ public/
```

## Přihlášení a úložiště v první verzi
- Rozhraní `AuthProvider`. Demo přihlášení: výběr ukázkového uživatele + heslo z `ADMIN_DEMO_PASSWORD`, jen při `DEMO_MODE`. Bez nastaveného hesla je admin vypnutý.
- Rozhraní `StorageProvider`: lokální disk, později Supabase Storage. Soukromé dokumenty nikdy do `public/`.
- Cesty `demo/...` v datech nemají skutečné soubory. Vytvoř je jako jednostránková PDF s nápisem UKÁZKA při nastavení databáze.
