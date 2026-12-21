# 04 – Design

Výchozí směr: **světlý „editorial“** – hodně bílého místa, velké fotky, patkové nadpisy. Všechny barvy, písma a zaoblení patří do `src/design/tokens.css`, ať jde styl vyměnit na jednom místě. Pokud dostaneš odkaz nebo snímek požadovaného stylu, má přednost před touto stránkou.

| Token | Hodnota |
|---|---|
| pozadí | `#FAF7F2` |
| plocha | `#FFFFFF` |
| text | `#1D211F` |
| text tlumený | `#5F665F` |
| primární (zelená) | `#1F4D3A` |
| akcent (cihlová) | `#A4532F` |
| písek | `#E8DFD0` |
| linka | `#E3DDD2` |

- Nadpisy: patkové písmo s plnou českou diakritikou (např. Fraunces); text: Inter. Přes `next/font`.
- Fotky 4:3 na kartách, na detailu mozaika 1 velká + 4 malé.
- Pohyb střídmý: přechod fotek, zvýraznění značky na mapě; respektovat `prefers-reduced-motion`.
- Admin používá stejné tokeny, ale sans písmo, menší rozestupy a tmavý boční panel v primární barvě. Stav vždy barvou i textem.
- Mobil: filtry ve vysouvacím panelu, na detailu přilepené tlačítko „Mám zájem“.
- Stavy loading, prázdno a chyba u každé obrazovky. Kontrast alespoň WCAG AA.

Než postavíš celý web, ukaž domovskou stránku, výpis a detail a nech si je schválit.
