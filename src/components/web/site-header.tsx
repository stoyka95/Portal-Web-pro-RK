import Link from "next/link";
import { Arrow, buttonClass } from "./button";
import { Container } from "./container";
import { NavLink } from "./nav-link";

export const NAV = [
  { href: "/prodej", label: "Prodej" },
  { href: "/pronajem", label: "Pronájem" },
  { href: "/prodat-nemovitost", label: "Chci prodat" },
  { href: "/makleri", label: "Makléři" },
  { href: "/blog", label: "Rádce" },
  { href: "/kontakt", label: "Kontakt" },
] as const;

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-2 font-serif text-lg sm:text-xl ${light ? "text-on-primary" : "text-primary"}`}>
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-primary font-serif text-[13px] tracking-tight text-on-primary">
        D<span className="text-[#e3a07f]">·</span>K
      </span>
      <span>
        Dvorek <span className="text-accent-strong">&amp;</span> Klíč
      </span>
      <span className="sr-only">– úvodní stránka</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 pt-3">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4 rounded-full border border-line/80 bg-surface/80 pl-3 pr-2 shadow-card backdrop-blur-md supports-[backdrop-filter]:bg-surface/70 sm:pl-4">
          <Logo />
          <nav aria-label="Hlavní" className="hidden lg:block">
            <ul className="flex items-center gap-1 text-sm font-medium">
              {NAV.map((item) => (
                <li key={item.href}>
                  <NavLink href={item.href} className="rounded-full px-4 py-2 transition-colors hover:bg-surface-muted hover:text-ink" activeClassName="bg-primary-soft text-primary">
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/oblibene" className="hidden size-10 items-center justify-center rounded-full hover:bg-surface-muted sm:inline-flex" aria-label="Oblíbené nabídky">
              <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path d="M10 16.5s-6.5-3.9-6.5-8.6A3.6 3.6 0 0 1 10 5.6a3.6 3.6 0 0 1 6.5 2.3c0 4.7-6.5 8.6-6.5 8.6z" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link
              href="/prodat-nemovitost"
              className={buttonClass("primary", "max-lg:hidden", true)}
            >
              Ocenit nemovitost
              <Arrow />
            </Link>
            <details className="group relative lg:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="text-base leading-none">≡</span> Menu
              </summary>
              <nav aria-label="Hlavní (mobil)" className="card absolute right-0 z-30 mt-3 w-72 p-2">
                <ul>
                  {NAV.map((item) => (
                    <li key={item.href}>
                      <NavLink href={item.href} className="block rounded-2xl px-4 py-3 font-medium hover:bg-surface-muted" activeClassName="bg-primary-soft text-primary">
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                  <li>
                    <Link href="/oblibene" className="block rounded-2xl px-4 py-3 font-medium hover:bg-bg">
                      Oblíbené
                    </Link>
                  </li>
                </ul>
              </nav>
            </details>
          </div>
        </div>
      </Container>
    </header>
  );
}
