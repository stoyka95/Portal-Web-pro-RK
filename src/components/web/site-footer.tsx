import Link from "next/link";
import { cacheLife } from "next/cache";
import { categorySlug } from "@/lib/labels";
import { getAgency, getBranches } from "@/server/public/content";
import { Arrow, buttonClass } from "./button";
import { Container } from "./container";
import { DarkScene } from "./dark-scene";
import { LogoMark } from "./logo-mark";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Nabídky",
    links: [
      { href: `/prodej/${categorySlug.flat}`, label: "Byty na prodej" },
      { href: `/prodej/${categorySlug.house}`, label: "Domy na prodej" },
      { href: `/prodej/${categorySlug.land}`, label: "Pozemky" },
      { href: `/prodej/${categorySlug.commercial}`, label: "Komerční prostory" },
      { href: `/pronajem/${categorySlug.flat}`, label: "Byty k pronájmu" },
      { href: "/prodej?zobrazeni=mapa", label: "Nabídky na mapě" },
    ],
  },
  {
    title: "Služby",
    links: [
      { href: "/prodat-nemovitost", label: "Prodej nemovitosti" },
      { href: "/prodat-nemovitost#odhad-formular", label: "Ocenění zdarma" },
      { href: "/hlidaci-pes", label: "Hlídací pes nabídek" },
      { href: "/oblibene", label: "Oblíbené nabídky" },
      { href: "/porovnat", label: "Porovnání nabídek" },
    ],
  },
  {
    title: "Kancelář",
    links: [
      { href: "/makleri", label: "Naši makléři" },
      { href: "/blog", label: "Rádce a články" },
      { href: "/caste-dotazy", label: "Časté dotazy" },
      { href: "/kontakt", label: "Kontakt a pobočky" },
    ],
  },
];

const HOURS = "Po–Pá 9–18 h, víkend po domluvě";

export async function SiteFooter() {
  "use cache";
  cacheLife("days");
  const [agency, branches] = await Promise.all([getAgency(), getBranches()]);
  const phone = branches.find((b) => b.phone)?.phone ?? null;
  const tel = phone ? `tel:${phone.replace(/\s/g, "")}` : null;

  return (
    <footer className="pt-12 pb-3 print:hidden">
      <Container>
        <div className="relative isolate overflow-hidden rounded-card bg-primary-deep text-on-primary">
          <DarkScene />
          {/* Výzva k akci */}
          <div className="flex flex-col gap-4 border-b border-on-primary/10 px-6 py-6 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-on-primary/60 uppercase">Prodáváte nebo pronajímáte?</p>
              <p className="mt-1 font-serif text-xl leading-snug sm:text-2xl">Odhad ceny vaší nemovitosti do 48 hodin, zdarma.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/prodat-nemovitost#odhad-formular" className={buttonClass("accent", "", true)}>
                Chci ocenit nemovitost
                <Arrow />
              </Link>
              {tel ? (
                <a href={tel} className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ring-1 ring-on-primary/25 transition-colors hover:bg-on-primary/10">
                  <PhoneIcon />
                  {phone}
                </a>
              ) : null}
            </div>
          </div>

          {/* Odkazy a kontakty */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 px-6 py-8 sm:grid-cols-3 sm:px-10 lg:grid-cols-[1.4fr_repeat(4,1fr)] lg:gap-6">
            <div className="col-span-2 sm:col-span-3 lg:col-span-1">
              <p className="flex items-center gap-3 font-serif text-xl">
                <LogoMark className="h-10 w-auto" light />
                <span>
                Dvorek <span className="text-[#f0a184]">&amp;</span> Klíč
                </span>
              </p>
              <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-on-primary/70">
                Prodej a pronájem bytů, domů a pozemků. Každou nemovitost známe osobně a ke každé řekneme i to nepříjemné dřív, než to zjistíte sami.
              </p>
              <ul className="mt-4 space-y-1.5 text-[13px]">
                {tel ? (
                  <li className="flex items-center gap-3">
                    <PhoneIcon />
                    <a href={tel} className="hover:underline">
                      {phone}
                    </a>
                  </li>
                ) : null}
                {agency.email ? (
                  <li className="flex items-center gap-3">
                    <MailIcon />
                    <a href={`mailto:${agency.email}`} className="hover:underline">
                      {agency.email}
                    </a>
                  </li>
                ) : null}
                <li className="flex items-center gap-3">
                  <ClockIcon />
                  <span className="text-on-primary/80">{HOURS}</span>
                </li>
              </ul>
            </div>
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-on-primary/55 uppercase">{col.title}</p>
                <ul className="mt-3 space-y-1.5 text-[13px]">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-on-primary/85 transition-colors hover:text-on-primary hover:underline underline-offset-4">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-on-primary/55 uppercase">Pobočky</p>
              <ul className="mt-3 space-y-3 text-[13px]">
                {branches.map((b) => (
                  <li key={b.name}>
                    <address className="not-italic">
                      <p className="font-semibold">{b.name}</p>
                      {b.address ? <p className="text-on-primary/70">{b.address}</p> : null}
                      {b.phone ? (
                        <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="text-on-primary/85 hover:underline">
                          {b.phone}
                        </a>
                      ) : null}
                    </address>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Právní řádek */}
          <div className="flex flex-col gap-2 border-t border-on-primary/10 px-6 py-4 text-[11px] text-on-primary/55 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
            <p className="max-w-3xl">
              © {new Date().getFullYear()} {agency.name}
              {agency.ico ? ` · IČO ${agency.ico}` : ""} · Realitní zprostředkovatel podle zákona č. 39/2020 Sb., pojištěný pro případ odpovědnosti za škodu.
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              <li>
                <Link href="/zasady-zpracovani-udaju" className="hover:text-on-primary hover:underline">
                  Zásady zpracování údajů
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="hover:text-on-primary hover:underline">
                  Cookies
                </Link>
              </li>
              <li>Fotografie: Unsplash</li>
            </ul>
          </div>
        </div>
      </Container>
    </footer>
  );
}

const icon = "size-4 shrink-0 text-on-primary/60";

function PhoneIcon() {
  return (
    <svg viewBox="0 0 20 20" className={icon} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 3h3l1.5 4-2 1.2a9 9 0 0 0 5.3 5.3l1.2-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A14 14 0 0 1 2.5 4.6 1.5 1.5 0 0 1 4 3z" strokeLinejoin="round" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg viewBox="0 0 20 20" className={icon} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
      <path d="M3 5.5l7 5 7-5" strokeLinejoin="round" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg viewBox="0 0 20 20" className={icon} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6v4l2.5 2" strokeLinecap="round" />
    </svg>
  );
}
