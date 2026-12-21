import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@electric-sql/pglite"],
  // SQL soubory čte server při startu databáze v paměti (Vercel).
  outputFileTracingIncludes: {
    "/**": ["./db/migrations/*.sql", "./seed/seed.sql", "./.data/snapshot.tar.gz", "./assets/fonts/*.ttf", "./node_modules/@electric-sql/pglite/dist/*.{wasm,data}"],
  },
  // Fotky mají v názvu unikátní id, takže se nemění: optimalizované verze drží cache 31 dní.
  images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 2678400 },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
