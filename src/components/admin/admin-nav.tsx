"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "./nav-items";

function isActive(path: string, href: string) {
  return href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function AdminNav({ items, variant }: { items: NavItem[]; variant: "side" | "bar" }) {
  const path = usePathname();
  if (variant === "bar") {
    return (
      <nav aria-label="Administrace" className="overflow-x-auto">
        <ul className="flex w-max gap-1 px-3 pb-2">
          {items.map((it) => (
            <li key={it.href}>
              <Link href={it.href} aria-current={isActive(path, it.href) ? "page" : undefined}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/80 aria-[current=page]:bg-white aria-[current=page]:text-primary-deep">
                <Icon d={it.icon} />
                {it.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label="Administrace">
      <ul className="space-y-0.5">
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href} aria-current={isActive(path, it.href) ? "page" : undefined}
              className="flex items-center gap-3 rounded-2xl px-3 py-2 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-primary-deep">
              <Icon d={it.icon} />
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
