import Link from "next/link";
import { buttonClass } from "./button";
import { Container } from "./container";

export function NotFoundView() {
  return (
    <Container className="py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-strong">Chyba 404</p>
      <h1 className="mt-2 text-4xl">Tuto stránku jsme nenašli</h1>
      <p className="mx-auto mt-3 max-w-prose text-muted">Možná se změnila adresa, nebo nabídka už není aktuální.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className={buttonClass("primary")}>
          Na úvod
        </Link>
        <Link href="/prodej" className={buttonClass("secondary")}>
          Nabídky
        </Link>
      </div>
    </Container>
  );
}
