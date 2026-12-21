import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { roleLabel } from "@/server/auth/types";
import { AdminNav } from "@/components/admin/admin-nav";
import { CommandPalette } from "@/components/admin/command-palette";
import { NAV_ITEMS } from "@/components/admin/nav-items";
import { logoutAction } from "@/app/admin/prihlaseni/actions";

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const items = NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(user.role));
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`;
  const userBox = (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-semibold text-white">{initials}</span>
      <span className="min-w-0 text-sm leading-tight">
        <span className="block truncate font-semibold text-white">{user.firstName} {user.lastName}</span>
        <span className="block text-xs text-white/60">{roleLabel[user.role]}</span>
      </span>
    </div>
  );
  return (
    <div className="lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 bg-primary-deep p-4 lg:flex">
        <Link href="/admin" className="flex items-center gap-2.5 px-2 pt-1">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white font-serif text-xs whitespace-nowrap text-primary-deep">D·K</span>
          <span className="font-serif text-lg text-white">Administrace</span>
        </Link>
        <CommandPalette items={items} />
        <AdminNav items={items} variant="side" />
        <div className="mt-auto space-y-3 rounded-2xl bg-white/5 p-3">
          {userBox}
          <div className="flex gap-2 text-xs">
            <Link href="/" className="rounded-full px-2.5 py-1 text-white/70 hover:bg-white/10 hover:text-white">Web</Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded-full px-2.5 py-1 text-white/70 hover:bg-white/10 hover:text-white">Odhlásit</button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 bg-primary-deep lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            {userBox}
            <form action={logoutAction}>
              <button type="submit" className="rounded-full border border-white/20 px-3 py-1 text-xs text-white">Odhlásit</button>
            </form>
          </div>
          <AdminNav items={items} variant="bar" />
        </header>
        <main id="obsah" className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Načítám administraci…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
