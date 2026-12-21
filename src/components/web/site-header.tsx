import Link from "next/link";
import { Container } from "./container";

export const NAV = [
  { href: "/prodej", label: "Prodej" },
  { href: "/pronajem", label: "Pronájem" },
  { href: "/prodat-nemovitost", label: "Chci prodat" },
  { href: "/makleri", label: "Makléři" },
  { href: "/blog", label: "Rádce" },
  { href: "/kontakt", label: "Kontakt" },
] as const;

export function Logo() {
  return (
    <Link href="/" className="flex items-baseline gap-1.5 font-serif text-xl font-semibold text-primary sm:text-2xl">
      Dvorek <span className="text-accent">&amp;</span> Klíč
      <span className="sr-only">– úvodní stránka</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-bg/95 backdrop-blur supports-[backdrop-filter]:bg-bg/80">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Hlavní" className="hidden lg:block">
          <ul className="flex items-center gap-7 text-sm font-medium">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-primary hover:underline underline-offset-8">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href="/prodat-nemovitost"
          className="hidden rounded-md bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover lg:inline-flex"
        >
          Ocenit nemovitost
        </Link>
        <details className="group relative lg:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-lg leading-none">≡</span> Menu
          </summary>
          <nav aria-label="Hlavní (mobil)" className="absolute right-0 z-30 mt-2 w-64 rounded-lg border border-line bg-surface p-2 shadow-card">
            <ul>
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="block rounded-md px-3 py-3 font-medium hover:bg-bg">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </details>
      </Container>
    </header>
  );
}
