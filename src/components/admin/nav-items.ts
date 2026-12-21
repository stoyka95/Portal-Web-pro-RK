import type { Role } from "@/server/auth/types";

export type NavItem = { href: string; label: string; icon: string; roles?: Role[] };

/** Navigace administrace. Skrytí položky je jen pohodlí – práva hlídá server. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Přehled", icon: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" },
  { href: "/admin/nabidky", label: "Nabídky", icon: "M4 21V8l8-5 8 5v13M9 21v-6h6v6" },
  { href: "/admin/poptavky", label: "Poptávky", icon: "M4 5h16v11H8l-4 4V5z" },
  { href: "/admin/obchody", label: "Obchody", icon: "M4 7h16v12H4zM9 7V5h6v2M4 12h16" },
  { href: "/admin/kalendar", label: "Kalendář", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/admin/ukoly", label: "Úkoly", icon: "M9 11l3 3 8-8M20 12v7H4V5h11" },
  { href: "/admin/parovani", label: "Párování", icon: "M8 7a4 4 0 100 8 4 4 0 000-8zM16 9a4 4 0 100 8 4 4 0 000-8z" },
  { href: "/admin/smlouvy", label: "Smlouvy", icon: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" },
  { href: "/admin/dokumenty", label: "Dokumenty", icon: "M3 7h6l2 2h10v10H3z" },
  { href: "/admin/kontakty", label: "Kontakty", icon: "M16 19v-1a4 4 0 00-8 0v1M12 11a3 3 0 100-6 3 3 0 000 6zM20 19v-1a3 3 0 00-2-2.8M17 5.2a3 3 0 010 5.6" },
];
