import type { Metadata } from "next";
import { NotFoundView } from "@/components/web/not-found-view";

// Interní stránka: proxy ji vrací se stavem 404 pro neznámou nabídku.
export const metadata: Metadata = { title: "Stránka nenalezena", robots: { index: false } };

export default function Page() {
  return <NotFoundView />;
}
