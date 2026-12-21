/** Načte MapLibre až v prohlížeči a nastaví cestu k web workeru (soubor z public/, viz scripts/copy-maplibre-worker.mjs). */
export async function loadMaplibre() {
  const maplibre = await import("maplibre-gl");
  if (!maplibre.getWorkerUrl().includes("/maplibre/")) maplibre.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  return maplibre;
}
