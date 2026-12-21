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
    <footer className="pb-3 pt-16">
      <Container>
        <div className="relative overflow-hidden rounded-card bg-primary-deep text-on-primary">
          <div className="aurora opacity-40" aria-hidden="true" />
          <div className="relative grid gap-10 p-8 sm:grid-cols-2 sm:p-12 lg:grid-cols-4">
            <div>
              <p className="font-serif text-3xl">
                Dvorek <span className="text-[#e3a07f]">&amp;</span> Klíč
              </p>
              <p className="mt-3 text-sm opacity-85">{agency.name}</p>
              <p className="text-sm opacity-85">IČO {agency.ico}</p>
              <p className="mt-3 text-sm opacity-85">
                Realitní zprostředkovatel podle zákona č. 39/2020 Sb., pojištěný pro případ odpovědnosti za škodu.
              </p>
            </div>
            {branches.map((b) => (
              <div key={b.name} className="rounded-3xl bg-on-primary/5 p-5 ring-1 ring-on-primary/10">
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
          </div>
          <div className="relative border-t border-on-primary/15 px-8 py-5 text-xs opacity-75 sm:px-12">
            © {new Date().getFullYear()} {agency.name}. Fotografie: Unsplash (autoři v CREDITS).
          </div>
        </div>
      </Container>
    </footer>
  );
}
