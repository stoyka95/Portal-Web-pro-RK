import type { MetadataRoute } from "next";
import { isDemo, siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  // Demo se neindexuje vůbec.
  if (isDemo()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/oblibene", "/porovnat", "/hlidaci-pes/", "/skoncila/", "/nenalezeno", "/report/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
