import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { citySlug } from "@/lib/filters";
import { categorySlug } from "@/lib/labels";
import { allPosts, getTeam } from "@/server/public/content";
import { cityCombos, publicSlugs } from "@/server/public/listings";

/** Jen zveřejněné stránky: žádné /skoncila, oblíbené, porovnání ani kombinace filtrů. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [slugs, combos, team, posts] = await Promise.all([publicSlugs(), cityCombos(), getTeam(), allPosts()]);
  const statics = ["", "/prodej", "/pronajem", "/prodat-nemovitost", "/hlidaci-pes", "/makleri", "/blog", "/kontakt", "/caste-dotazy", "/zasady-zpracovani-udaju", "/cookies"];
  const cats = new Set(combos.map((c) => `${c.offerType === "rent" ? "/pronajem" : "/prodej"}/${categorySlug[c.category]}`));
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 })),
    ...[...cats].map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...combos.map((c) => ({
      url: `${base}${c.offerType === "rent" ? "/pronajem" : "/prodej"}/${categorySlug[c.category]}/${citySlug(c.city)}`,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...slugs.map((s) => ({ url: `${base}/nemovitost/${s}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...team.map((m) => ({ url: `${base}/makleri/${m.slug}`, changeFrequency: "monthly" as const, priority: 0.4 })),
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.publishedAt || undefined, changeFrequency: "monthly" as const, priority: 0.4 })),
  ];
}
