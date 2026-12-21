import Link from "next/link";
import { cacheLife } from "next/cache";
import { categorySlug } from "@/lib/labels";
import { getAgency, getBranches } from "@/server/public/content";
import { Arrow, buttonClass } from "./button";
import { Container } from "./container";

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
    <footer className="pt-16 pb-3 print:hidden">
      <Container>
        <div className="overflow-hidden rounded-card bg-primary-deep text-on-primary">
          {/* Výzva k akci */}
          <div className="flex flex-col gap-6 border-b border-on-primary/10 p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-[0.18em] text-on-primary/60 uppercase">Prodáváte nebo pronajímáte?</p>
              <p className="mt-2 font-serif text-3xl leading-tight sm:text-4xl">Odhad ceny vaší nemovitosti do 48 hodin, zdarma.</p>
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
          <div className="grid gap-10 p-8 sm:grid-cols-2 sm:p-12 lg:grid-cols-[1.3fr_repeat(3,1fr)]">
            <div>
              <p className="font-serif text-3xl">
                Dvorek <span className="text-[#f0a184]">&amp;</span> Klíč
              </p>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-on-primary/75">
                Prodej a pronájem bytů, domů a pozemků. Každou nemovitost známe osobně a ke každé řekneme i to nepříjemné dřív, než to zjistíte sami.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm">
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
                <p className="text-xs font-semibold tracking-[0.18em] text-on-primary/60 uppercase">{col.title}</p>
                <ul className="mt-4 space-y-2.5 text-sm">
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
          </div>

          {/* Pobočky */}
          {branches.length ? (
            <div className="grid gap-3 px-8 pb-8 sm:grid-cols-2 sm:px-12 sm:pb-12 lg:grid-cols-3">
              {branches.map((b) => (
                <address key={b.name} className="rounded-2xl bg-on-primary/5 p-5 text-sm not-italic ring-1 ring-on-primary/10">
                  <p className="flex items-center gap-2 font-semibold">
                    <PinIcon />
                    {b.name}
                  </p>
                  {b.address ? <p className="mt-2 text-on-primary/75">{b.address}</p> : null}
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    {b.phone ? (
                      <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="hover:underline">
                        {b.phone}
                      </a>
                    ) : null}
                    {b.email ? (
                      <a href={`mailto:${b.email}`} className="text-on-primary/75 hover:text-on-primary hover:underline">
                        {b.email}
                      </a>
                    ) : null}
                  </p>
                </address>
              ))}
            </div>
          ) : null}

          {/* Právní řádek */}
          <div className="flex flex-col gap-3 border-t border-on-primary/10 px-8 py-6 text-xs text-on-primary/65 sm:px-12 lg:flex-row lg:items-center lg:justify-between">
            <p>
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
function PinIcon() {
  return (
    <svg viewBox="0 0 20 20" className={icon} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M10 17.5s-5.5-5-5.5-9a5.5 5.5 0 0 1 11 0c0 4-5.5 9-5.5 9z" />
      <circle cx="10" cy="8.5" r="1.8" />
    </svg>
  );
}
