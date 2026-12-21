import Link from "next/link";
import { Arrow, buttonClass } from "./button";
import { Container } from "./container";
import { Glass } from "./glass";
import { LogoMark } from "./logo-mark";
import { MainNav, MobileMenu } from "./main-nav";
import { NavLink } from "./nav-link";

export const NAV = [
  { href: "/prodej", label: "Prodej" },
  { href: "/pronajem", label: "Pronájem" },
  { href: "/prodat-nemovitost", label: "Chci prodat" },
  { href: "/makleri", label: "Makléři" },
  { href: "/blog", label: "Rádce" },
  { href: "/kontakt", label: "Kontakt" },
] as const;

const MOBILE_NAV = [...NAV, { href: "/oblibene", label: "Oblíbené" }];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-2.5 font-serif text-lg sm:text-xl ${light ? "text-on-primary" : "logo text-primary"}`}>
      <LogoMark className="h-8 w-auto sm:h-9" light={light} />
      <span>
        Dvorek <span className="logo-amp text-accent-strong">&amp;</span> Klíč
      </span>
      <span className="sr-only">– úvodní stránka</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-40 pt-3">
      <Container>
        <div className="relative isolate flex h-16 items-center justify-between gap-4 rounded-full pl-3 pr-2 sm:pl-4">
          <Glass tone="auto" lens />
          <Logo />
          <MainNav items={NAV} />
          <div className="flex items-center gap-2">
            <Link href="/oblibene" className="nav-icon hidden size-10 items-center justify-center rounded-full sm:inline-flex" aria-label="Oblíbené nabídky">
              <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path d="M10 16.5s-6.5-3.9-6.5-8.6A3.6 3.6 0 0 1 10 5.6a3.6 3.6 0 0 1 6.5 2.3c0 4.7-6.5 8.6-6.5 8.6z" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link href="/prodat-nemovitost" className={buttonClass("primary", "max-lg:hidden", true)}>
              Ocenit nemovitost
              <Arrow />
            </Link>
            <MobileMenu>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="menu-icon" /> Menu
              </summary>
              <nav aria-label="Hlavní (mobil)" className="mobile-panel absolute right-0 z-30 mt-4 w-72 rounded-card p-2 text-ink">
                <Glass className="glass-solid" />
                <ul>
                  {MOBILE_NAV.map((item, i) => (
                    <li key={item.href} style={{ "--i": i } as React.CSSProperties}>
                      <NavLink href={item.href} className="block rounded-2xl px-4 py-3 font-medium active:bg-ink/5" activeClassName="bg-primary/10 text-primary">
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
            </MobileMenu>
          </div>
        </div>
      </Container>
    </header>
  );
}
