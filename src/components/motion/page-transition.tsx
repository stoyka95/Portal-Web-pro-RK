import { ViewTransition, type ReactNode } from "react";

/**
 * Přechod mezi stránkami: starý obsah rychle zmizí, nový se jemně objeví.
 * Používá se v template.tsx, který se při změně stránky připojí znovu.
 * Stará stránka se nefotí samostatně (byla by celá, i mimo obrazovku, a po skoku
 * nahoru by poskočila): zmizí s výřezem obrazovky (root). Nová začíná rovnou nahoře.
 * Dotahování obsahu (Suspense) a změna filtrů se neanimují.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ default: "page-in", filter: "none" }}
      exit="none"
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  );
}
