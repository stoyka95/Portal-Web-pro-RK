/** Načte MapLibre až v prohlížeči a nastaví cestu k web workeru (soubor z public/, viz scripts/copy-maplibre-worker.mjs). */
export async function loadMaplibre() {
  // Styly mapy se stahují až s mapou, ne s každou stránkou.
  const [maplibre] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")]);
  if (!maplibre.getWorkerUrl().includes("/maplibre/")) maplibre.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  return maplibre;
}
