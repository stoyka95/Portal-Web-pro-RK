import type { ReactNode } from "react";
import { Words } from "@/components/motion/words";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";
import { Card, Container, Eyebrow } from "./container";

/** Úvodní karta podstránky: drobečky, nadtitulek, H1 a perex. */
export function PageHero({
  title,
  eyebrow,
  intro,
  crumbs,
  children,
  aside,
}: {
  title: string;
  eyebrow?: string;
  intro?: ReactNode;
  crumbs: Crumb[];
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <Container className="pt-4 sm:pt-6">
      <Card className="relative overflow-hidden p-6 sm:p-10">
        <div className="aurora opacity-[0.12]" aria-hidden="true" />
        <div className={`relative ${aside ? "grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_auto]" : ""}`}>
          <div>
            <Breadcrumbs items={crumbs} />
            <div className="mt-5">{eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}</div>
            <h1 className="max-w-3xl text-3xl sm:text-5xl"><Words text={title} /></h1>
            {intro ? <div className="mt-4 max-w-2xl text-muted">{intro}</div> : null}
            {children}
          </div>
          {aside}
        </div>
      </Card>
    </Container>
  );
}
