# 04 – Design

Směr: **měkké bento**. Teplé světlé pozadí a na něm bílé karty s velkým zaoblením a jemným stínem. Každá sekce webu je karta nebo mřížka karet, nic „nevisí“ volně na pozadí. Velké fotky, patkové nadpisy, výrazný, ale vždy vypnutelný pohyb.
(Změna podle klienta 21. 12. 2026, původně světlý „editorial“. Inspirace: Magic UI, Aceternity UI, BentoGrids, Godly. Komponenty jsou napsané vlastní v Tailwindu, bez dalších knihoven.)

Všechny barvy, písma, zaoblení, stíny a časování patří do `src/design/tokens.css`, ať jde styl vyměnit na jednom místě. Pokud dostaneš odkaz nebo snímek požadovaného stylu, má přednost před touto stránkou.

## Tokeny

| Token | Hodnota | Použití |
|---|---|---|
| pozadí | `#FAFAF9` | plocha stránky mezi kartami (moderní neutrální) |
| plocha | `#FFFFFF` | karty |
| plocha tlumená | `#F4F4F2` | vnořené prvky v kartě (pole, přepínače) |
| text | `#111413` | |
| text tlumený | `#63686A` | |
| primární (zelená) | `#0F5132` | tlačítka, aktivní stav, tmavé karty |
| primární tmavá | `#0A2419` | tmavé bento karty, patička |
| primární jemná | `#EEF6F1` | výběr (chipy filtru, aktivní menu, vybraný termín) |
| akcent (oranžová) | `#E2623B` | dekorace, špendlíky, tečky nadtitulků |
| akcent sytý | `#C44A26` | text a plná tlačítka v akcentu (kontrast AA s bílou) |
| písek | `#F1F1EE` | tónovaná karta, skeletony |
| linka | `#EAEAE7` | jemné okraje karet |

- Zaoblení: karta 24 px (`rounded-card`), vnořený prvek 16 px (`rounded-lg`), pole 12 px, tlačítka a chipy jako pilulka (`rounded-full`).
- Stín karty: dvouvrstvý a měkký; při najetí karta vystoupí o 4 px a stín zesílí.
- Mezery: mezi kartami 16 px (mobil) / 24 px (desktop), uvnitř karty 24–40 px.

## Logo

- Dům s dvorkem a klíčem, SVG překreslené z dodaného PNG. Tvar je jen v `src/lib/brand-mark.ts`, na webu `LogoMark`, v PDF záhlaví první strany.
- Na světlém zelený dům a oranžový klíč, na tmavém bílý dům a světlejší klíč.
- Ikony (favicon, Apple, manifest) vytvoří `npx tsx scripts/brand-icons.ts`; pro 16–48 px je zjednodušená kresba.

## Tekuté sklo

- Vrstva `Glass` (světlá, tmavá, automatická): průhledný tón, rozmazání, světlá horní hrana, vnitřní stín. S `lens` se obraz na okraji láme; jen Chromium s myší a aspoň 8 jádry, jinde je sklo bez lomu.
- Kde: hlavička, hledání na úvodu, popisky v karuselu (bez lomu), mapa (tlačítko, seznam, karta) a spodní lišta detailu. Obsahové karty zůstávají plné.
- Malé prvky na fotkách mají `glass-chip` (na dotyku bez rozmazání kvůli plynulosti), štítky `glass-edge`.
- Rodič skla nesmí mít `filter`, `opacity` ani `clip-path`, jinak sklo přestane rozmazávat. Sklo proto není rodič obsahu, ale vrstva pod ním.
- Při omezené průhlednosti v systému je sklo plné.

## Písmo

- Nadpisy: Libre Baskerville; text: DM Sans (obě s plnou českou diakritikou), přes `next/font`.
- H1 na úvodu až 72 px; čísla v bento kartách serifem a velká.
- Nadtitulek sekce: malé verzálky v akcentu, nebo pilulka s tečkou.

## Rozvržení

- **Hlavička**: plovoucí lišta z tekutého skla, přilepená nahoře, odsazená od okraje. Nad tmavou scénou (`DarkScene`) přepne na tmavé sklo se světlým textem.
- **Úvod**: tmavě zelená scéna s nadpisem, hledáním a „dveřmi do domu“ (fotka v oblouku), které se při scrollu otevřou přes celou obrazovku. Pak karusel vybraných nabídek, rozšiřující se panely kategorií, pás měst, nové nabídky, příběh prodeje, tmavá scéna s balíčky karet (makléři a reference) a články.
- **Výpis**: filtry v levé kartě, výsledky jako karty; mapa v kartě.
- **Detail**: galerie v kartě, parametry, popis, energie, historie ceny, poloha a hypotéka jako samostatné karty; makléř v přilepené kartě vpravo.
- **Patička**: tmavá karta v primární tmavé barvě.
- Fotky 4:3 na kartách, na detailu mozaika 1 velká + 4 malé.

## Pohyb (výrazný)

| Prvek | Chování |
|---|---|
| Odhalení při scrollu | karty vyjedou 24 px zespodu a zprůhlední se postupně (stagger 60 ms) |
| Aurora | statický rozmazaný barevný přechod v hero kartě (bez animace kvůli výkonu) |
| Marquee | nekonečný pás referencí a lokalit, pozastaví se při najetí |
| Zoom fotky | při najetí na kartu nabídky fotka zvětší na 105 % |
| Dveře do domu | úvodní fotka v oblouku se při načtení pootevře a při scrollu rozšíří na celou obrazovku (`HeroDoor`) |
| Nadpis po slovech | H1 se složí po slovech (`Words`) |
| Karta do detailu | fotka z karty se plynule zvětší do hlavní fotky detailu (`PhotoMorph`), detail se přednačte při najetí (`DetailLink`) |
| Kapka v menu | skleněná kapka klouže za kurzorem a fokusem, cestou se protáhne; jinak stojí na aktuální stránce (`MainNav`) |
| Mobilní menu | rozvine se z tlačítka, položky naskočí po jedné; zavře ho výběr, klik vedle a Escape (`MobileMenu`) |
| Karusel nabídek | tažení myší s dojezdem, prst, šipky (`CardCarousel`) |
| Příběh prodeje | kroky se rozsvěcují podél čáry a fotka v oblouku se mění (`SellStory`) |
| Balíček karet | horní karta se odhodí tažením nebo šipkou (`CardDeck`) |
| Panely kategorií | panel pod kurzorem nebo s fokusem se rozšíří |
| CTA šipka | hlavní tlačítko má vpravo šipku v kroužku; při najetí tlačítko ztmavne a šipka se posune o 3 px. Žádný lesk. |

- Přednostně `transform` a `opacity`; výjimky jsou `clip-path` u dveří a příběhu prodeje a `flex-grow` u panelů kategorií.
- Při `prefers-reduced-motion` je všechno vypnuté: obsah je hned vidět, čísla jsou konečná a marquee stojí jako zalamovaný seznam.
- Bez JavaScriptu je obsah vidět celý (odhalení se zapíná třídou na `<html>` až po hydrataci).

## Pravidla

- Admin používá stejné tokeny, ale sans písmo, menší rozestupy, menší zaoblení a tmavý boční panel v primární barvě. Bez dekorativních animací. Stav vždy barvou i textem.
- Mobil: filtry ve vysouvacím panelu, na detailu přilepené tlačítko „Mám zájem“.
- Stavy loading, prázdno a chyba u každé obrazovky, také jako karty.
- Kontrast alespoň WCAG AA, i textu na fotce a na auroře.
- Pohyb podle scrollu a tažení řeší knihovna Motion (schváleno 21. 12. 2026), zbytek CSS. Další knihovny animací nepřidávat bez souhlasu. Inspirace: Aceternity UI, vlastní kód, bez „tech“ efektů (záře, paprsky, mřížky); „AI vzhled“ hlídat: maximálně jeden dekorativní efekt na sekci.

## Výpis nabídek a mapa

- Filtry jsou v modálním okně (nativní `<dialog>`): na mobilu vyjede zdola, na desktopu je uprostřed. Změna se hned projeví v URL a počet v tlačítku „Zobrazit N nabídek“ se přepočítá.
- Aktivní filtry jsou nad výsledky jako odebíratelné chipy.
- Režim mapa: mapa přes celou šířku, cenové štítky se shlukováním, po kliknutí plovoucí karta nabídky, seznam ve vysouvacím panelu.
- Formulářové prvky mají jednotnou třídu `rk-input` (pole, select) a `rk-switch` (přepínač).

