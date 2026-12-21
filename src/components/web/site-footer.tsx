import Link from "next/link";
import { cacheLife } from "next/cache";
import { getAgency, getBranches } from "@/server/public/content";
import { Container } from "./container";
import { NAV } from "./site-header";

export async function SiteFooter() {
  "use cache";
  cacheLife("days");
  const [agency, branches] = await Promise.all([getAgency(), getBranches()]);
  return (
    <footer className="mt-24 bg-primary text-on-primary">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-serif text-2xl">Dvorek &amp; Klíč</p>
          <p className="mt-3 text-sm opacity-85">{agency.name}</p>
          <p className="text-sm opacity-85">IČO {agency.ico}</p>
          <p className="mt-3 text-sm opacity-85">
            Realitní zprostředkovatel podle zákona č. 39/2020 Sb., pojištěný pro případ odpovědnosti za škodu.
          </p>
        </div>
        {branches.map((b) => (
          <div key={b.name}>
            <p className="font-semibold">{b.name}</p>
            <address className="mt-2 text-sm not-italic opacity-85">
              {b.address}
              <br />
              {b.phone ? <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="hover:underline">{b.phone}</a> : null}
              <br />
              {b.email ? <a href={`mailto:${b.email}`} className="hover:underline">{b.email}</a> : null}
            </address>
          </div>
        ))}
        <nav aria-label="Patička">
          <ul className="space-y-2 text-sm">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="opacity-85 hover:underline hover:opacity-100">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/zasady-zpracovani-udaju" className="opacity-85 hover:underline hover:opacity-100">
                Zásady zpracování údajů
              </Link>
            </li>
            <li>
              <Link href="/cookies" className="opacity-85 hover:underline hover:opacity-100">
                Cookies
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
      <Container className="border-t border-on-primary/20 py-6 text-xs opacity-75">
        © {new Date().getFullYear()} {agency.name}. Fotografie: Unsplash (autoři v CREDITS).
      </Container>
    </footer>
  );
}
