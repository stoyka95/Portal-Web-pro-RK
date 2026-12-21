import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareView } from "@/components/web/compare-view";
import { Container } from "@/components/web/container";
import { PageHero } from "@/components/web/page-hero";

export const metadata: Metadata = { title: "Porovnání nabídek", robots: { index: false, follow: true } };

export default function Page() {
  return (
    <>
      <PageHero crumbs={[{ name: "Úvod", href: "/" }, { name: "Oblíbené", href: "/oblibene" }, { name: "Porovnání" }]} eyebrow="Porovnání" title="Nabídky vedle sebe" />
      <Container className="mt-4 sm:mt-6">
        <Suspense fallback={<div className="card h-96 animate-pulse" />}>
          <CompareView />
        </Suspense>
      </Container>
    </>
  );
}
