# 02 – Veřejný web

## Mapa stránek
| URL | Obsah |
|---|---|
| `/` | hledání v hlavičce (prodej/pronájem, typ, město, cena), vybrané a nové nabídky, „Chci prodat“, tým, reference, články |
| `/prodej`, `/pronajem` | výpis |
| `/prodej/byty/praha` (typ, město) | indexovatelné vstupní stránky s vlastním nadpisem a krátkým textem |
| `/nemovitost/[slug]` | detail |
| `/prodat-nemovitost` | postup služby a formulář pro odhad |
| `/hlidaci-pes` | uložené hledání s potvrzením e-mailem |
| `/oblibene`, `/porovnat` | uložené v prohlížeči, bez účtu |
| `/makleri`, `/makleri/[slug]` | profily a jejich nabídky |
| `/blog`, `/blog/[slug]`, `/kontakt`, `/caste-dotazy` | obsah |
| `/zasady-zpracovani-udaju`, `/cookies` | právní texty |

## Výpis a filtry
- Typ nabídky, kategorie, dispozice (víc najednou), město, cena od–do, plocha od–do, stav, konstrukce, vlastnictví, energetická třída, vybavení, balkon/terasa/sklep/garáž/parkování/výtah/zahrada, zvířata (pronájem).
- Řazení: nejnovější, cena, cena za m², plocha.
- Filtry žijí v URL, jdou sdílet a funguje tlačítko zpět. Počet výsledků se mění hned.
- Přepínač mřížka / seznam / mapa; na desktopu mapa vedle seznamu, se shlukováním značek.
- Karta: 3–5 fotek k listování, cena, cena za m², dispozice, plocha, lokalita, štítky (Novinka, Rezervováno, Zlevněno), srdíčko.
- Prázdný výsledek nabídne uvolnit filtr nebo nastavit hlídacího psa.

## Detail
Galerie s lightboxem, cena a poplatky, klíčové parametry, popis, vybavení, energetická třída se štítkem, půdorys, přibližná poloha na mapě, historie ceny, hypoteční kalkulačka (sazbu zadává návštěvník, výsledek je orientační), makléř, formulář dotazu, výběr termínu prohlídky, podobné nabídky, tisk do PDF, sdílení.

Rezervovaná nabídka zůstává vidět se štítkem. Prodaná a pronajatá vrací 410 a nabídne podobné.

## Formuláře
- Zod na serveru, honeypot a omezení četnosti, srozumitelné chyby, potvrzení na stránce.
- U každého odkaz na zásady zpracování. Marketingový souhlas je zvlášť a nezaškrtnutý.
- Poptávka vytvoří kontakt (nebo najde podle e-mailu), poptávku a e-mail do `email_outbox`.
- Rezervace prohlídky: volné sloty z `settings.booking` minus kalendář makléře. Zápis v transakci s `pg_advisory_xact_lock` podle makléře a kontrolou překryvu; stav `planned`, makléř potvrdí.

## SEO
- Vše indexovatelné renderované na serveru, výpisy a detail s revalidací po změně v adminu.
- Unikátní title a description, canonical, Open Graph s titulní fotkou, `sitemap.xml`, `robots.txt`, drobečky.
- Kombinace filtrů nad rámec typ + město mají `noindex` a canonical na vstupní stránku.
- JSON-LD: `RealEstateAgent`, `RealEstateListing` s `Offer`, `BreadcrumbList`, `FAQPage`, `Article`. Jen údaje viditelné na stránce; rozšířené výsledky to nezaručí.
- Cíle: LCP do 2,5 s, INP do 200 ms, CLS do 0,1; Lighthouse SEO 95+, přístupnost 90+ (měřeno s `DEMO_MODE=false`).
- `next/image`, fotky s `alt`, lokální fonty.
