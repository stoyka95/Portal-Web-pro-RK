# 03 – Administrace

Ovládání pro každodenní práci: hutné tabulky s filtry a hledáním, rychlá akce z řádku, hledání přes všechno (Ctrl+K), funguje i na telefonu v terénu.

## Dashboard
Nové poptávky bez odpovědi (a jak dlouho čekají), dnešní prohlídky, úkoly po termínu, smlouvy čekající na podpis, chyby publikace, končící výhradní smlouvy a PENB, obchody podle fáze, očekávané a vybrané provize, výkon makléřů.

## Nabídky
- Seznam, koncept → příprava → zveřejněno → rezervováno → prodáno/pronajato → archiv.
- Editor po sekcích, průběžné ukládání, náhled jako na webu, fotky přetažením (pořadí, titulní, popisky).
- Kontrola před zveřejněním: cena, popis, aspoň 3 fotky, energetická třída u budov, podepsaná zprostředkovatelská smlouva (lze potvrdit ručně s důvodem v auditu).
- Záložky: Přehled, Fotky, Dokumenty, Publikace, Poptávky, Prohlídky, Smlouvy, Historie.

## Publikace („kde je ten inzerát“)
U nabídky řádek za každý portál: stav, odkaz, poslední synchronizace, platnost, chyba srozumitelně, tlačítka publikovat / aktualizovat / stáhnout. Souhrnná tabulka nabídky × portály. Graf zobrazení a poptávek po portálech.

## Report pro majitele
Za zvolené období: zobrazení, poptávky, prohlídky a zpětná vazba, doporučení makléře. Tisk do PDF a sdílení tajným odkazem s omezenou platností. Bez jmen a kontaktů zájemců.

## Poptávky a zájemci
- Kanban i tabulka: nová → kontaktováno → prohlídka → jednání → vyhráno/ztraceno.
- Přiřazení makléři, měření doby první odpovědi, šablony odpovědí, z poptávky jedním klikem prohlídka nebo úkol.
- Import z portálů bez duplicit (`source` + `external_id`).

## Kontakty (CRM)
Jeden kontakt může nabízet i hledat. Časová osa: hovory, e-maily, poznámky, prohlídky, smlouvy, dokumenty. Sloučení duplicit, export údajů a anonymizace (GDPR).

## Párování
Požadavky zájemců proti nabídkám: typ, kategorie, dispozice, město, cena, plocha. U shody je vidět, co sedí a co ne. Upozornění při nové nabídce; hromadné oslovení jen lidí se souhlasem a po potvrzení.

## Obchody
Fáze od nabírání po předání, kontrolní seznam pro každou fázi (LV, PENB, rezervace, kupní smlouva, úschova, katastr, předání), provize, termíny.

## Kalendář
Měsíc, týden, den, filtr po makléřích; typy prohlídka, předání, podpis, schůzka, focení. Kolize se hlídají. Po prohlídce zpětná vazba. iCal odkaz pro každého makléře (tabulka `calendar_feeds`), odkaz jde zneplatnit.

## Smlouvy
1. Vybrat šablonu a obchod, pole `{{...}}` se předvyplní, chybějící se zvýrazní.
2. Náhled, úpravy, stav `in_review` → `ready`. PDF.
3. Odeslat k podpisu: poskytovatel (mock, DigiSign, Signi), podepisující a pořadí. Před odesláním potvrzovací obrazovka s příjemci a dokumentem.
4. Stav podle webhooku; u mocku tlačítka „simulovat podpis / odmítnutí“.
5. Podepsané PDF se uloží do dokumentů a jeho obsah se už nemění.

Šablony jsou verzované. Bez `legal_reviewed_at` ukazuje smlouva výrazné varování a mimo demo nejde odeslat.

## Dokumenty, úkoly, nastavení
Úložiště s typem, platností a vazbou; úkoly s termínem a připomínkou; uživatelé a role, pobočky, portály, šablony, pracovní doba, retence, audit.
