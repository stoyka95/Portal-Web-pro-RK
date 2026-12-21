import { ViewTransition, type ReactNode } from "react";

/**
 * Přechod mezi stránkami: starý obsah rychle zmizí, nový se jemně objeví.
 * Používá se v template.tsx, který se při změně stránky připojí znovu.
 * Dotahování obsahu (Suspense) a změna filtrů se neanimují.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ default: "page-in", filter: "none" }}
      exit={{ default: "page-out", filter: "none" }}
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  );
}
