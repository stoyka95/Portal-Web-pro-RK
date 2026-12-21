# Jak začít

1. Rozbalte ZIP do prázdné složky a otevřete ji v Claude Code.
2. Stáhněte fotky (Node 20+): `node scripts/download-photos.mjs`
3. Přegenerujte data k dnešnímu dni: `node seed/generate.mjs`
4. Vložte Claude Code tento první prompt:

```text
Přečti CLAUDE.md, db/README.md a všechny soubory v docs/.
Stáhni fotky (scripts/download-photos.mjs) a vygeneruj data (seed/generate.mjs).
Zkontroluj, že se fotky opravdu stáhly, a namátkou se na deset z nich podívej:
nehodí-li se k nemovitosti (cizí loga, lidé, úplně jiný motiv), vyřaď je z manifestu.
Potom mi ukaž plán etapy 1 (struktura, stránky, co bude mock) a po mém potvrzení ji postav.
Po každé etapě spusť kontroly z docs/07-etapy.md a napiš, co funguje a co ne.
```

## Než to ukážete klientovi

- „Dvorek & Klíč Reality“ je smyšlený pracovní název. Neověřoval jsem, že se tak žádná firma nejmenuje.
- Vzory smluv nejsou právní dokumenty. Ostrý provoz chce advokáta.
- Napojení na Sreality, DigiSign a Signi půjde vyzkoušet až s přístupy od poskytovatelů.
- Na Vercelu se bez externí databáze neuloží změny ani nahrané soubory. Veřejné demo s funkčním adminem chce nejdřív PostgreSQL nebo Supabase.
