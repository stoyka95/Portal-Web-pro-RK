import type { StyleSpecification } from "maplibre-gl";

/**
 * Styl mapy. Vlastní poskytovatel přes NEXT_PUBLIC_MAP_STYLE_URL (vektorový styl),
 * jinak rastrové dlaždice z NEXT_PUBLIC_MAP_TILES_URL nebo veřejný OpenStreetMap
 * (jen pro vývoj a demo – pro ostrý provoz zvolte poskytovatele podle jeho podmínek).
 */
export function mapStyle(): string | StyleSpecification {
  const styleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
  if (styleUrl) return styleUrl;
  const tiles = process.env.NEXT_PUBLIC_MAP_TILES_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  return {
    version: 8,
    sources: {
      osm: {
        type: "raster",
        tiles: [tiles],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© přispěvatelé OpenStreetMap",
      },
    },
    layers: [{ id: "osm", type: "raster", source: "osm" }],
  };
}
