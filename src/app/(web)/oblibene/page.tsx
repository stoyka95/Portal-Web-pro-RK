import type { Metadata } from "next";
import { Container } from "@/components/web/container";
import { FavoritesView } from "@/components/web/favorites-view";
import { PageHero } from "@/components/web/page-hero";

export const metadata: Metadata = { title: "Oblíbené nabídky", robots: { index: false, follow: true } };

export default function Page() {
  return (
    <>
      <PageHero crumbs={[{ name: "Úvod", href: "/" }, { name: "Oblíbené" }]} eyebrow="Uloženo v prohlížeči" title="Oblíbené nabídky" intro="Bez registrace. Vyberte dvě až čtyři nabídky a porovnejte je vedle sebe." />
      <Container className="mt-4 sm:mt-6">
        <FavoritesView />
      </Container>
    </>
  );
}
