// Turbopack nepřibalí web worker MapLibre; zkopírujeme ho do public/ a mapa ho načte přes setWorkerUrl.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/maplibre", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");
