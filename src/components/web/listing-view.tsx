"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";

/** Mřížka nebo seznam podle `?zobrazeni=`. Přepíná se v prohlížeči, bez nového načtení stránky. */
export function ListingViewList({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  const view = params.get("zobrazeni") === "seznam" ? "seznam" : "mrizka";
  return (
    <ul
      data-view={view}
      className="group/list mt-6 grid gap-4 sm:gap-6 data-[view=mrizka]:sm:grid-cols-2 data-[view=mrizka]:xl:grid-cols-3"
    >
      {children}
    </ul>
  );
}

/** Odkaz stránkování, který zachová aktuální zobrazení (to se mění bez serveru). */
export function ViewAwareLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const view = useSearchParams().get("zobrazeni");
  const [path, query = ""] = href.split("?");
  const q = new URLSearchParams(query);
  q.delete("zobrazeni");
  if (view) q.set("zobrazeni", view);
  const qs = q.toString();
  return <Link href={qs ? `${path}?${qs}` : `${path}?`} {...props} />;
}
