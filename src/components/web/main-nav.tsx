"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";

type Item = { href: string; label: string };
type Drop = {
  left: number;
  right: number;
  dir: "left" | "right";
  still: boolean;
};

const isActive = (path: string, href: string) =>
  path === href || path.startsWith(`${href}/`);

/** Hlavní menu na počítači: skleněná kapka klouže za kurzorem a fokusem, jinak stojí na aktuální stránce. */
export function MainNav({ items }: { items: readonly Item[] }) {
  return (
    <nav aria-label="Hlavní" className="hidden lg:block">
      <Suspense fallback={<NavList items={items} path="" />}>
        <LiveNav items={items} />
      </Suspense>
    </nav>
  );
}

function LiveNav({ items }: { items: readonly Item[] }) {
  return <NavList items={items} path={usePathname()} />;
}

function NavList({ items, path }: { items: readonly Item[]; path: string }) {
  const list = useRef<HTMLUListElement>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  // Po kliknutí kapka čeká na cíli, i když kurzor odjede dřív, než se stránka načte.
  const [clicked, setClicked] = useState<{ href: string; from: string } | null>(
    null,
  );
  const [drop, setDrop] = useState<Drop | null>(null);

  const waiting = clicked && clicked.from === path ? clicked.href : null;
  const current = items.find((i) => isActive(path, i.href))?.href ?? null;
  const target = pointed ?? waiting ?? current;

  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const place = (still: boolean) => {
      const li = target
        ? ul.querySelector<HTMLElement>(`[data-href="${target}"]`)
        : null;
      if (!li || !ul.offsetWidth) {
        setDrop(null);
        return;
      }
      const left = li.offsetLeft;
      const right = ul.offsetWidth - left - li.offsetWidth;
      setDrop((d) =>
        d && d.left === left && d.right === right
          ? d
          : {
              left,
              right,
              dir: d && left < d.left ? "left" : "right",
              still: still || !d,
            },
      );
    };
    place(false);
    // První hlášení observeru přijde hned po připojení, to nic nemění.
    let first = true;
    const ro = new ResizeObserver(() => {
      if (!first) place(true);
      first = false;
    });
    ro.observe(ul);
    return () => ro.disconnect();
  }, [target]);

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="nav-drop"
        data-shown={drop ? "" : undefined}
        data-dir={drop?.dir}
        data-still={drop?.still ? "" : undefined}
        style={drop ? { left: drop.left, right: drop.right } : undefined}
      />
      <ul
        ref={list}
        className="flex items-center text-sm font-medium"
        onPointerLeave={() => setPointed(null)}
        onBlur={() => setPointed(null)}
      >
        {items.map((item) => (
          <li key={item.href} data-href={item.href} className="relative">
            <Link
              href={item.href}
              aria-current={isActive(path, item.href) ? "page" : undefined}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setPointed(item.href);
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible"))
                  setPointed(item.href);
              }}
              onClick={() => setClicked({ href: item.href, from: path })}
              className="nav-link block rounded-full px-4 py-2.5"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Mobilní menu: nativní <details> (funguje i bez JavaScriptu), rozvine se z tlačítka. Zavře ho výběr, klik vedle a Escape. */
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const outside = (e: PointerEvent) => {
      if (el.open && e.target instanceof Node && !el.contains(e.target))
        el.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !el.open) return;
      el.open = false;
      el.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  return (
    <details
      ref={root}
      className="mobile-menu group relative lg:hidden"
      onClick={(e) => {
        if (
          e.target instanceof Element &&
          e.target.closest("a") &&
          root.current
        )
          root.current.open = false;
      }}
    >
      {children}
    </details>
  );
}
