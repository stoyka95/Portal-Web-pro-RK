import type { Metadata } from "next";
import { LegalPage } from "@/components/web/legal-page";

export const metadata: Metadata = { title: "Cookies", alternates: { canonical: "/cookies" } };

export default function Page() {
  return (
    <LegalPage title="Cookies a úložiště v prohlížeči" updated="21. 12. 2026">
      <p>Web nepoužívá reklamní ani analytické cookies. Proto se vás na souhlas neptáme.</p>
      <h2>Co ukládáme</h2>
      <ul>
        <li>
          <strong>Oblíbené a porovnání:</strong> seznam nabídek, které si označíte srdíčkem, ukládáme jen ve vašem prohlížeči (localStorage). Neodchází
          k nám.
        </li>
        <li>
          <strong>Technicky nezbytné cookies</strong> pro přihlášení do administrace (jen pro zaměstnance).
        </li>
      </ul>
      <h2>Mapa</h2>
      <p>Mapové podklady se načítají od poskytovatele dlaždic, který při tom vidí vaši IP adresu. Pokud budeme přidávat analytiku, zeptáme se nejdřív na souhlas.</p>
    </LegalPage>
  );
}
