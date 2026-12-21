"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { mapStyle } from "@/lib/map-style";
import { loadMaplibre } from "@/lib/maplibre";
import type { MapPin } from "@/server/public/types";

type Props = {
  pins: MapPin[];
  total: number;
  /** Seznam nabídek (vykreslený na serveru) do vysouvacího panelu. */
  children: ReactNode;
};

/**
 * Mapa přes celou šířku jako na velkých realitních portálech: cenové špendlíky se shlukováním,
 * po kliknutí plovoucí karta nabídky, seznam ve vysouvacím panelu. Jen přibližné polohy.
 */
export function ListingMap({ pins, total, children }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const selectedRef = useRef<string | null>(null);

  const pin = pins.find((p) => p.slug === selected) ?? null;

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
        dragRotate: false,
        pitchWithRotate: false,
      });
      m.touchZoomRotate.disableRotation();
      map.current = m;
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        m.addSource("pins", { type: "geojson", data: toGeoJson(pins), cluster: true, clusterRadius: 56, clusterMaxZoom: 14 });
        // Neviditelná vrstva: zajistí načtení dat zdroje, značky kreslíme jako HTML.
        m.addLayer({ id: "pins-hidden", type: "circle", source: "pins", paint: { "circle-radius": 0, "circle-opacity": 0 } });
        fit(m, pins, false);
        setReady(true);
      });

      const sync = () => {
        if (!m.getSource("pins")) return;
        const seen = new Set<string>();
        for (const f of m.querySourceFeatures("pins")) {
          if (f.geometry.type !== "Point") continue;
          const props = f.properties as Record<string, unknown>;
          const isCluster = Boolean(props.cluster);
          const key = isCluster ? `c${props.cluster_id}` : `p${props.slug}`;
          if (seen.has(key)) continue;
          seen.add(key);
          let marker = markers.current.get(key);
          if (!marker) {
            const node = document.createElement("button");
            node.type = "button";
            if (isCluster) {
              const count = Number(props.point_count);
              node.className = "rk-map-cluster";
              node.textContent = String(count);
              node.style.setProperty("--s", `${count < 10 ? 38 : count < 50 ? 46 : 54}px`);
              node.setAttribute("aria-label", `${count} nabídek, přiblížit`);
              const coords = f.geometry.coordinates as [number, number];
              const id = Number(props.cluster_id);
              node.addEventListener("click", async (e) => {
                e.stopPropagation();
                const zoom = await (m.getSource("pins") as GeoJSONSource).getClusterExpansionZoom(id);
                m.easeTo({ center: coords, zoom: zoom + 0.3 });
              });
            } else {
              const slug = String(props.slug);
              node.className = "rk-map-pin";
              node.dataset.slug = slug;
              node.textContent = String(props.short);
              node.setAttribute("aria-label", `${props.title}, ${props.price}`);
              node.addEventListener("click", (e) => {
                e.stopPropagation();
                setSelected(slug);
                setPanel(false);
              });
            }
            marker = new maplibre.Marker({ element: node, anchor: isCluster ? "center" : "bottom" }).setLngLat(f.geometry.coordinates as [number, number]);
            markers.current.set(key, marker);
          }
          marker.addTo(m);
          const node = marker.getElement();
          if (node.dataset.slug) node.classList.toggle("is-active", node.dataset.slug === selectedRef.current);
        }
        for (const [key, marker] of markers.current) {
          if (!seen.has(key)) {
            marker.remove();
            if (key.startsWith("c")) markers.current.delete(key);
          }
        }
      };
      m.on("moveend", sync);
      m.on("sourcedata", (e) => {
        if (e.sourceId === "pins" && e.isSourceLoaded) sync();
      });
      m.on("click", () => setSelected(null));
    })();
    const store = markers.current;
    return () => {
      cancelled = true;
      for (const marker of store.values()) marker.remove();
      store.clear();
      map.current?.remove();
      map.current = null;
    };
    // Mapa se vytváří jednou; změny bodů řeší druhý efekt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nové výsledky filtru: přepiš data a vycentruj.
  useEffect(() => {
    const m = map.current;
    const source = m?.getSource("pins") as GeoJSONSource | undefined;
    if (!m || !source) return;
    for (const marker of markers.current.values()) marker.remove();
    markers.current.clear();
    source.setData(toGeoJson(pins));
    fit(m, pins, true);
  }, [pins]);

  // Zvýraznění vybraného špendlíku.
  useEffect(() => {
    selectedRef.current = selected;
    for (const marker of markers.current.values()) {
      const node = marker.getElement();
      if (node.dataset.slug) node.classList.toggle("is-active", node.dataset.slug === selected);
    }
  }, [selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelected(null);
      setPanel(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="relative h-[calc(100dvh-10rem)] min-h-[30rem] overflow-hidden border-y border-line bg-sand sm:mx-3 sm:rounded-card sm:border lg:mx-4">
      <div className="absolute inset-0">
        <div ref={el} className="h-full w-full" role="region" aria-label="Mapa nabídek (přibližné polohy)" />
      </div>
      {!ready ? <div className="absolute inset-0 animate-pulse bg-sand" aria-hidden="true" /> : null}

      {/* Přepínač seznamu */}
      <button
        type="button"
        onClick={() => setPanel((v) => !v)}
        aria-expanded={panel}
        aria-controls="mapa-seznam"
        className="absolute top-3 left-3 z-10 inline-flex cursor-pointer items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-semibold shadow-card-hover ring-1 ring-line transition-colors hover:bg-surface-muted"
      >
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 5h12M4 10h12M4 15h12" strokeLinecap="round" />
        </svg>
        {panel ? "Skrýt seznam" : `Seznam (${total})`}
      </button>
      <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 rounded-full bg-ink/75 px-3 py-1 text-xs text-white backdrop-blur sm:block">
        Polohy jsou přibližné, přesnou adresu sdělí makléř.
      </p>

      {/* Panel se seznamem */}
      <aside
        id="mapa-seznam"
        aria-label="Seznam nabídek na mapě"
        className={`absolute inset-x-0 bottom-0 z-20 flex max-h-[75%] flex-col rounded-t-card bg-surface shadow-card-hover transition-transform duration-300 ease-rk sm:inset-x-auto sm:top-3 sm:bottom-3 sm:left-3 sm:max-h-none sm:w-[24rem] sm:rounded-card ${panel ? "translate-y-0 sm:translate-x-0" : "pointer-events-none translate-y-full sm:translate-x-[calc(-100%-1rem)] sm:translate-y-0"}`}
        inert={!panel}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <p className="text-sm font-semibold">
            {total} {total === 1 ? "nabídka" : total >= 2 && total <= 4 ? "nabídky" : "nabídek"}
          </p>
          <button type="button" onClick={() => setPanel(false)} aria-label="Zavřít seznam" className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-surface-muted">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
      </aside>

      {/* Plovoucí karta vybrané nabídky */}
      {pin ? (
        <article
          aria-label={pin.title}
          className="absolute inset-x-3 bottom-3 z-30 flex overflow-hidden rounded-2xl bg-surface shadow-card-hover ring-1 ring-line sm:inset-x-auto sm:right-14 sm:bottom-auto sm:top-3 sm:w-[22rem] sm:flex-col"
        >
          <Link href={`/nemovitost/${pin.slug}`} className="relative block w-32 shrink-0 bg-sand sm:aspect-[16/10] sm:w-full">
            {pin.photo ? <Image src={pin.photo} alt="" fill sizes="(min-width: 640px) 352px, 128px" className="object-cover" /> : null}
            {pin.reserved ? <span className="absolute top-2 left-2 rounded-full bg-accent-strong px-2 py-0.5 text-xs font-semibold text-on-accent">Rezervováno</span> : null}
          </Link>
          <div className="min-w-0 flex-1 p-4">
            <p className="text-lg font-semibold tracking-tight">{pin.price}</p>
            <h3 className="mt-0.5 line-clamp-2 font-sans text-sm font-medium tracking-normal">
              <Link href={`/nemovitost/${pin.slug}`} className="hover:text-primary">
                {pin.title}
              </Link>
            </h3>
            <p className="mt-1 truncate text-xs text-muted">
              {pin.location}
              {pin.area ? ` · ${pin.area.toLocaleString("cs-CZ")} m²` : ""}
            </p>
            <Link href={`/nemovitost/${pin.slug}`} className="mt-3 hidden text-sm font-semibold text-primary underline-offset-4 hover:underline sm:inline-block">
              Zobrazit detail
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setSelected(null)}
            aria-label="Zavřít kartu"
            className="absolute top-2 right-2 grid size-8 cursor-pointer place-items-center rounded-full bg-surface/90 shadow-card backdrop-blur hover:bg-surface"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </article>
      ) : null}
    </div>
  );
}

function toGeoJson(pins: MapPin[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: pins.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: p.pin },
      properties: { slug: p.slug, title: p.title, price: p.price, short: p.short },
    })),
  };
}

function fit(m: MapLibreMap, pins: MapPin[], animate: boolean) {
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
    { padding: 70, maxZoom: 14, duration: animate ? 600 : 0 },
  );
}
