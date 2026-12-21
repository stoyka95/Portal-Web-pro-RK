# 07 – Etapy a akceptace

Po každé etapě: `typecheck`, `lint`, testy, `build`, průchod v prohlížeči na desktopu i mobilu, krátká zpráva.

| Etapa | Obsah |
|---|---|
| 1 | projekt, databáze (`npm run db:reset` = migrace + seed), tokeny, domovská stránka, výpis, detail – ke schválení vzhledu |
| 2 | filtry, mapa, formuláře, rezervace prohlídek, hlídací pes, SEO |
| 3 | přihlášení, role, nabídky, fotky, poptávky, kontakty |
| 4 | obchody, kalendář, úkoly, párování, dashboard |
| 5 | smlouvy, PDF, mock podpis, dokumenty |
| 6 | publikace na portály (mock), report pro majitele, AML, GDPR, audit |
| 7 | přechod na Supabase a ostré integrace – jen po mém pokynu |

## Hotovo znamená
- [ ] Čistý klon + `npm install` + `npm run db:reset` + `npm run dev` funguje bez jediného klíče.
- [ ] Filtr se projeví v URL a po obnovení stránky zůstane.
- [ ] Test: veřejná odpověď neobsahuje `street`, `house_no`, `lat`, `lng`, `owner_contact_id`.
- [ ] Test: makléř neotevře cizí obchod, smlouvu ani AML, ani přímým voláním.
- [ ] Dvě souběžné rezervace stejného slotu: projde jen jedna.
- [ ] Dvakrát doručený webhook nezmění nic navíc.
- [ ] Budovu bez energetické třídy nejde zveřejnit.
- [ ] Smlouva jde od šablony po „podepsáno“ a PDF je v dokumentech.
- [ ] S `DEMO_MODE=true` neodejde žádný e-mail ani požadavek na cizí službu (mapové dlaždice se nepočítají).
- [ ] `sitemap.xml` obsahuje jen zveřejněné stránky; Lighthouse cíle z `02-web.md` splněné.
