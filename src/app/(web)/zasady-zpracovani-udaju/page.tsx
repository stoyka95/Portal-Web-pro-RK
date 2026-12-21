import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/web/legal-page";
import { getAgency } from "@/server/public/content";

export const metadata: Metadata = { title: "Zásady zpracování osobních údajů", alternates: { canonical: "/zasady-zpracovani-udaju" } };

export default async function Page() {
  const agency = await getAgency();
  return (
    <LegalPage title="Zásady zpracování osobních údajů" updated="21. 12. 2026">
      <p>
        Správcem osobních údajů je {agency.name}, IČO {agency.ico}
        {agency.email ? `, e-mail ${agency.email}` : ""}. Údaje zpracováváme podle nařízení (EU) 2016/679 (GDPR).
      </p>
      <h2>Jaké údaje a proč</h2>
      <ul>
        <li>
          <strong>Dotaz, prohlídka, odhad ceny, kontaktní formulář:</strong> jméno, e-mail, telefon a zpráva – abychom vám mohli odpovědět a jednat o
          smlouvě (čl. 6 odst. 1 písm. b).
        </li>
        <li>
          <strong>Hlídací pes:</strong> e-mail a parametry hledání – na základě vašeho souhlasu potvrzeného e-mailem (písm. a). Odhlásit se můžete
          jedním klikem v každém e-mailu.
        </li>
        <li>
          <strong>Marketingové e-maily:</strong> jen se samostatným souhlasem, který můžete kdykoli odvolat.
        </li>
        <li>
          <strong>Zprostředkování a AML:</strong> údaje nutné podle zákona č. 39/2020 Sb. a č. 253/2008 Sb. (písm. c), uchováváme po dobu stanovenou
          zákonem.
        </li>
      </ul>
      <h2>Jak dlouho</h2>
      <p>Dotazy bez navazující spolupráce mažeme nebo anonymizujeme do 3 let. Údaje, které musíme uchovat ze zákona, uchováváme po zákonnou dobu.</p>
      <h2>Kdo k údajům má přístup</h2>
      <p>Naši makléři a zpracovatelé, kteří pro nás zajišťují provoz webu a e-mailů. Údaje neprodáváme.</p>
      <h2>Vaše práva</h2>
      <p>
        Máte právo na přístup, opravu, výmaz, omezení zpracování, přenositelnost a vznést námitku; souhlas můžete kdykoli odvolat. Stížnost můžete podat u
        Úřadu pro ochranu osobních údajů. Napište nám přes <Link href="/kontakt" className="text-primary underline">kontaktní formulář</Link>.
      </p>
    </LegalPage>
  );
}
