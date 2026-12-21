"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Odkaz na detail nabídky. Celý detail se přednačte až při zájmu (najetí, dotyk, fokus),
 * takže se otevře hned a fotka z karty se do něj plynule zvětší.
 */
export function DetailLink({ slug, ...props }: Omit<ComponentProps<typeof Link>, "href" | "prefetch"> & { slug: string }) {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return <Link href={`/nemovitost/${slug}`} prefetch={wanted ? true : null} onPointerEnter={want} onTouchStart={want} onFocus={want} {...props} />;
}
