"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { mapStyle } from "@/lib/map-style";
import { loadMaplibre } from "@/lib/maplibre";

/** Kruh o poloměru ~300 m kolem posunuté polohy jako GeoJSON polygon. */
function circle([lng, lat]: [number, number], meters = 300, steps = 48) {
  const coords: [number, number][] = [];
  const dLat = meters / 111_320;
  const dLng = meters / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    coords.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [coords] } };
}

/** Přibližná poloha: jen kruh kolem posunutého bodu, nikdy přesná adresa. */
export function ApproxMap({ pin, label, className = "" }: { pin: [number, number]; label: string; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | undefined;
    (async () => {
      const maplibre = await loadMaplibre();
      if (cancelled || !el.current) return;
      const m = new maplibre.Map({
        container: el.current,
        style: mapStyle(),
        center: pin,
        zoom: 14,
        maxZoom: 15,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        m.addSource("area", { type: "geojson", data: circle(pin) });
        m.addLayer({ id: "area-fill", type: "fill", source: "area", paint: { "fill-color": "#A4532F", "fill-opacity": 0.18 } });
        m.addLayer({ id: "area-line", type: "line", source: "area", paint: { "line-color": "#A4532F", "line-width": 2 } });
      });
      destroy = () => m.remove();
    })();
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [pin]);
  return <div ref={el} role="img" aria-label={`Mapa s přibližnou polohou: ${label}`} className={`bg-sand ${className}`} />;
}
