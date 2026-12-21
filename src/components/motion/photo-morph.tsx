import { ViewTransition, type ReactElement } from "react";

/** Stejná fotka na kartě a v detailu: při přechodu se plynule zvětší z jedné do druhé. */
export function PhotoMorph({ slug, children }: { slug: string; children: ReactElement }) {
  return (
    <ViewTransition name={`foto-${slug}`} share="photo-morph" default="none">
      {children}
    </ViewTransition>
  );
}
