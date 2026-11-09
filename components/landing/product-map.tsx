"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import { useEffect, useRef, useState } from "react";

import { loadMapboxGl } from "@/lib/mapbox/client";

const CENTER = { longitude: -0.1365, latitude: 51.5136 };
const RADIUS_METERS = 700;

const MARKERS = [
  {
    longitude: -0.1365,
    latitude: 51.5136,
    label: "Candidate site",
    color: "#e11d2e",
    prominent: true,
  },
  {
    longitude: -0.1402,
    latitude: 51.5154,
    label: "Nearby business",
    color: "#f97316",
    prominent: false,
  },
  {
    longitude: -0.1328,
    latitude: 51.5122,
    label: "Nearby business",
    color: "#f97316",
    prominent: false,
  },
  {
    longitude: -0.1386,
    latitude: 51.5112,
    label: "Point of interest",
    color: "#2563eb",
    prominent: false,
  },
] as const;

function circlePolygon(radiusMeters: number) {
  const coordinates: [number, number][] = [];
  const latRadians = (CENTER.latitude * Math.PI) / 180;
  const dLat = radiusMeters / 111_320;
  const dLng = radiusMeters / (111_320 * Math.cos(latRadians));
  for (let i = 0; i <= 64; i++) {
    const angle = (i / 64) * 2 * Math.PI;
    coordinates.push([
      CENTER.longitude + dLng * Math.cos(angle),
      CENTER.latitude + dLat * Math.sin(angle),
    ]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Polygon" as const, coordinates: [coordinates] },
  };
}

function markerElement(color: string, label: string, prominent: boolean) {
  const root = document.createElement("div");
  root.style.position = "relative";
  root.style.width = "0";
  root.style.height = "0";

  const size = prominent ? 22 : 14;
  const dot = document.createElement("span");
  dot.style.position = "absolute";
  dot.style.left = "0";
  dot.style.top = "0";
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.transform = "translate(-50%, -50%)";
  dot.style.borderRadius = "999px";
  dot.style.background = color;
  dot.style.border = prominent ? "3px solid white" : "2px solid white";
  dot.style.boxShadow = "0 1px 4px rgba(15, 23, 42, 0.45)";

  const name = document.createElement("span");
  name.textContent = label;
  name.style.position = "absolute";
  name.style.left = `${size / 2 + 2}px`;
  name.style.top = "0";
  name.style.transform = "translateY(-50%)";
  name.style.maxWidth = prominent ? "160px" : "120px";
  name.style.overflow = "hidden";
  name.style.textOverflow = "ellipsis";
  name.style.whiteSpace = "nowrap";
  name.style.padding = prominent ? "2px 6px" : "1px 4px";
  name.style.borderRadius = "6px";
  name.style.border = "1px solid rgba(15, 23, 42, 0.12)";
  name.style.background = "rgba(255, 255, 255, 0.95)";
  name.style.color = "#0f172a";
  name.style.fontSize = prominent ? "13px" : "11px";
  name.style.fontWeight = "600";
  name.style.lineHeight = "1.3";
  name.style.fontFamily = "inherit";

  root.append(dot, name);
  return root;
}

export function ProductMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !token) return;

    let cancelled = false;
    let map: import("mapbox-gl").Map | null = null;
    const markers: import("mapbox-gl").Marker[] = [];

    void loadMapboxGl()
      .then((mapboxgl) => {
        if (cancelled) return;
        mapboxgl.accessToken = token;
        map = new mapboxgl.Map({
          container,
          style: "mapbox://styles/mapbox/light-v11",
          center: [CENTER.longitude, CENTER.latitude],
          zoom: 13.7,
          interactive: false,
          attributionControl: true,
          fadeDuration: 0,
        });
        map.dragRotate.disable();
        map.touchZoomRotate.disableRotation();
        for (const el of container.querySelectorAll(
          ".mapboxgl-ctrl-compass, .mapboxgl-ctrl-top-left, .mapboxgl-ctrl-top-right",
        )) {
          el.remove();
        }
        map.on("load", () => {
          if (cancelled || !map) return;
          map.resize();
          map.addSource("preview-radius", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: [circlePolygon(RADIUS_METERS)],
            },
          });
          map.addLayer({
            id: "preview-radius-fill",
            type: "fill",
            source: "preview-radius",
            paint: { "fill-color": "#4b90b8", "fill-opacity": 0.12 },
          });
          map.addLayer({
            id: "preview-radius-line",
            type: "line",
            source: "preview-radius",
            paint: {
              "line-color": "#4b90b8",
              "line-width": 1.5,
              "line-dasharray": [2, 2],
            },
          });
          for (const item of MARKERS) {
            const marker = new mapboxgl.Marker({
              element: markerElement(item.color, item.label, item.prominent),
              anchor: "center",
            })
              .setLngLat([item.longitude, item.latitude])
              .addTo(map);
            marker.getElement().style.zIndex = item.prominent ? "4" : "1";
            markers.push(marker);
          }
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    const observer = new ResizeObserver(() => map?.resize());
    observer.observe(container);

    return () => {
      cancelled = true;
      observer.disconnect();
      for (const marker of markers) marker.remove();
      map?.remove();
    };
  }, [token]);

  if (!token || failed) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas px-6 text-center text-sm text-slate">
        The location map will appear here when map data is available.
      </div>
    );
  }

  return (
    <>
      <div className="sitedecide-map h-full w-full overflow-hidden bg-canvas" ref={containerRef} />
      <div className="pointer-events-none absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-col gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-ink/8 bg-paper px-3 py-2 shadow-float">
          <span className="material-symbols-outlined text-[18px] text-ink">location_on</span>
          <span className="text-xs font-semibold text-ink">Candidate location</span>
        </div>
        <ul className="flex w-fit flex-col gap-1.5 rounded-xl border border-ink/8 bg-paper px-3 py-2 text-[11px] font-medium text-slate shadow-float">
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-[#e11d2e] ring-2 ring-white" />
            Candidate site
          </li>
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-[#f97316] ring-2 ring-white" />
            Nearby businesses
          </li>
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-[#2563eb] ring-2 ring-white" />
            Points of interest
          </li>
          <li className="flex items-center gap-2">
            <span className="size-2.5 rounded-full border border-dashed border-[#4b90b8] bg-[#4b90b8]/20" />
            Study area
          </li>
        </ul>
      </div>
    </>
  );
}
