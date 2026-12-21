import type { ReactNode } from "react";

/** Nekonečný pás. Druhá kopie je jen vizuální (aria-hidden), čtečka přečte obsah jednou. */
export function Marquee({ children, label, duration = 50 }: { children: ReactNode; label: string; duration?: number }) {
  return (
    <div className="marquee" role="region" aria-label={label} style={{ ["--marquee-duration" as string]: `${duration}s` }}>
      <div className="marquee-track">{children}</div>
      <div className="marquee-track" aria-hidden="true" inert>
        {children}
      </div>
    </div>
  );
}
