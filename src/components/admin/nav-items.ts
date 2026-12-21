import type { Role } from "@/server/auth/types";

export type NavItem = { href: string; label: string; icon: string; roles?: Role[] };

/** Navigace administrace. Skrytí položky je jen pohodlí – práva hlídá server. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Přehled", icon: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" },
  { href: "/admin/nabidky", label: "Nabídky", icon: "M4 21V8l8-5 8 5v13M9 21v-6h6v6" },
  { href: "/admin/poptavky", label: "Poptávky", icon: "M4 5h16v11H8l-4 4V5z" },
  { href: "/admin/kontakty", label: "Kontakty", icon: "M16 19v-1a4 4 0 00-8 0v1M12 11a3 3 0 100-6 3 3 0 000 6zM20 19v-1a3 3 0 00-2-2.8M17 5.2a3 3 0 010 5.6" },
];
