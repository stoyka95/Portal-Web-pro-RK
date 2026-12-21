"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { mapStyle } from "@/lib/map-style";
import { loadMaplibre } from "@/lib/maplibre";
import type { MapPin } from "@/server/public/types";

const PRIMARY = "#1F4D3A";
const ACCENT = "#A4532F";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Mapa nabídek se shlukováním značek. Jen přibližné polohy. */
export function ListingMap({ pins, className = "" }: { pins: MapPin[]; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const maplibre = await loadMaplibre();
      if (cancelled || !el.current) return;
      const m = new maplibre.Map({
        container: el.current,
        style: mapStyle(),
        center: [15.4, 49.8],
        zoom: 6,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
      map.current = m;
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        m.addSource("pins", { type: "geojson", data: toGeoJson(pins), cluster: true, clusterRadius: 45, clusterMaxZoom: 14 });
        m.addLayer({
          id: "clusters",
          type: "circle",
          source: "pins",
          filter: ["has", "point_count"],
          paint: { "circle-color": PRIMARY, "circle-radius": ["step", ["get", "point_count"], 16, 10, 22, 30, 28], "circle-stroke-width": 3, "circle-stroke-color": "#fff" },
        });
        m.addLayer({
          id: "cluster-count",
          type: "symbol",
          source: "pins",
          filter: ["has", "point_count"],
          layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13 },
          paint: { "text-color": "#fff" },
        });
        m.addLayer({
          id: "pin",
          type: "circle",
          source: "pins",
          filter: ["!", ["has", "point_count"]],
          paint: { "circle-color": ACCENT, "circle-radius": 8, "circle-stroke-width": 3, "circle-stroke-color": "#fff" },
        });
        fit(m, pins);

        m.on("click", "clusters", async (e) => {
          const f = e.features?.[0];
          const id = f?.properties?.cluster_id;
          if (typeof id !== "number" || f?.geometry.type !== "Point") return;
          const zoom = await (m.getSource("pins") as GeoJSONSource).getClusterExpansionZoom(id);
          m.easeTo({ center: f.geometry.coordinates as [number, number], zoom });
        });
        m.on("click", "pin", (e) => {
          const f = e.features?.[0];
          if (!f || f.geometry.type !== "Point") return;
          const p = f.properties as { slug: string; title: string; price: string; photo: string };
          const img = p.photo ? `<img src="${escapeHtml(p.photo)}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px;margin-bottom:6px">` : "";
          new maplibre.Popup({ offset: 12, maxWidth: "240px" })
            .setLngLat(f.geometry.coordinates as [number, number])
            .setHTML(`${img}<a href="/nemovitost/${encodeURIComponent(p.slug)}" style="font-weight:600;color:${PRIMARY}">${escapeHtml(p.title)}</a><div>${escapeHtml(p.price)}</div>`)
            .addTo(m);
        });
        for (const layer of ["clusters", "pin"]) {
          m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
          m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
        }
      });
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // Mapa se vytváří jednou; změny bodů řeší druhý efekt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    const source = m?.getSource("pins") as GeoJSONSource | undefined;
    if (!m || !source) return;
    source.setData(toGeoJson(pins));
    fit(m, pins);
  }, [pins]);

  return <div ref={el} className={`overflow-hidden rounded-lg bg-sand ${className}`} role="region" aria-label="Mapa nabídek (přibližné polohy)" />;
}

function toGeoJson(pins: MapPin[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: pins.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: p.pin },
      properties: { slug: p.slug, title: p.title, price: p.price, photo: p.photo ?? "" },
    })),
  };
}

function fit(m: MapLibreMap, pins: MapPin[]) {
  if (!pins.length) return;
  if (pins.length === 1) {
    m.jumpTo({ center: pins[0].pin, zoom: 13 });
    return;
  }
  const lng = pins.map((p) => p.pin[0]);
  const lat = pins.map((p) => p.pin[1]);
  m.fitBounds(
    [
      [Math.min(...lng), Math.min(...lat)],
      [Math.max(...lng), Math.max(...lat)],
    ],
    { padding: 50, maxZoom: 14, duration: 0 },
  );
}
