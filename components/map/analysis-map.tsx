"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import type { GeoJSONSource, Map as MapboxMap, Marker } from "mapbox-gl";
import { useCallback, useEffect, useRef, useState } from "react";

import { loadIsochrone, lookupPlace } from "@/app/actions/map";
import { MapControls } from "@/components/map/map-controls";
import { MapLegend } from "@/components/map/map-legend";
import { loadMapboxGl } from "@/lib/mapbox/client";
import type { MarkerColors } from "@/lib/map/marker-colors";
import { DEFAULT_MARKER_COLORS } from "@/lib/map/marker-colors";
import { markerColor, markerGroupKey, placeSite, type Isochrone, type MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

const MAP_STYLE = "mapbox://styles/mapbox/standard";
const MAP_SUPPORTS_3D = MAP_STYLE.includes("standard");
const VIEW_3D_PITCH = 60;

const LIGHT_PRESETS = [
  { id: "dawn", label: "Dawn" },
  { id: "day", label: "Day" },
  { id: "dusk", label: "Dusk" },
  { id: "night", label: "Night" },
] as const;

type LightPreset = (typeof LIGHT_PRESETS)[number]["id"];
/** Mapbox Standard extrudes buildings around this zoom and above. */
const VIEW_3D_MIN_ZOOM = 17;
const RADIUS_SOURCE = "sitedecide-radius";
const ISO_SOURCE = "sitedecide-isochrone";
const EMPTY = { type: "FeatureCollection" as const, features: [] };

type AnalysisMapProps = {
  view: MapView;
  markerColors?: MarkerColors;
  className?: string;
  onViewChange?: (view: MapView) => void;
  onMarkerColorChange?: (group: string, color: string) => void;
};

export function AnalysisMap({
  view,
  markerColors = DEFAULT_MARKER_COLORS,
  className,
  onViewChange,
  onMarkerColorChange,
}: AnalysisMapProps) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ map: MapboxMap; mapboxgl: typeof import("mapbox-gl").default } | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const initialViewRef = useRef(view);
  const viewRef = useRef(view);
  const onViewChangeRef = useRef(onViewChange);
  const labelEditRef = useRef(0);
  const isoRequestRef = useRef(0);
  const framedRef = useRef<string | null>(null);
  const cameraBefore3DRef = useRef<{
    center: [number, number];
    zoom: number;
    bearing: number;
  } | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [is3DView, setIs3DView] = useState(false);
  const [lightPreset, setLightPreset] = useState<LightPreset>("day");
  const [namedKinds, setNamedKinds] = useState<string[]>([]);
  const lightPresetRef = useRef<LightPreset>("day");
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const requestKey = view.isochrone
    ? `${view.center.latitude},${view.center.longitude},${view.isochrone.profile},${view.isochrone.contoursMinutes.join(",")}`
    : null;
  const isLoading = requestKey !== null && settledKey !== requestKey;
  const isoError = failure?.key === requestKey ? failure.message : null;

  useEffect(() => {
    viewRef.current = view;
    onViewChangeRef.current = onViewChange;
  }, [onViewChange, view]);

  const moveSitePin = useCallback((point: MapView["center"]) => {
    const notify = onViewChangeRef.current;
    if (!notify) return;
    const current = viewRef.current;
    if (!current.markers.some((marker) => marker.kind === "site")) return;

    const editId = ++labelEditRef.current;
    notify(placeSite(current, point, "Selected location", true));
    void lookupPlace(point)
      .then((place) => {
        if (labelEditRef.current !== editId || !place) return;
        onViewChangeRef.current?.(
          placeSite(viewRef.current, point, place.fullAddress ?? place.name, true),
        );
      })
      .catch(() => undefined);
  }, []);
  const moveSitePinRef = useRef(moveSitePin);
  moveSitePinRef.current = moveSitePin;

  const updateIsochrone = useCallback((isochrone: Isochrone | null) => {
    const notify = onViewChangeRef.current;
    if (!notify) return;
    const current = viewRef.current;
    if (!isochrone) {
      const next: MapView = { ...current };
      delete next.isochrone;
      notify(next);
      return;
    }
    const next: MapView = { ...current, isochrone };
    delete next.radiusMeters;
    if (current.markers.some((marker) => marker.kind === "site")) {
      notify(next);
      return;
    }
    const editId = ++labelEditRef.current;
    notify(placeSite(next, current.center, "Selected location", false));
    void lookupPlace(current.center)
      .then((place) => {
        if (labelEditRef.current !== editId || !place) return;
        onViewChangeRef.current?.(
          placeSite(viewRef.current, current.center, place.fullAddress ?? place.name, false),
        );
      })
      .catch(() => undefined);
  }, []);

  const removeMarkerKind = useCallback((group: string) => {
    const notify = onViewChangeRef.current;
    if (!notify || group === "site") return;
    const current = viewRef.current;
    notify({
      ...current,
      markers: current.markers.filter((marker) => markerGroupKey(marker) !== group),
    });
  }, []);

  const removeContour = useCallback(
    (minute: number) => {
      const isochrone = viewRef.current.isochrone;
      if (!isochrone) return;
      const contoursMinutes = isochrone.contoursMinutes.filter((value) => value !== minute);
      updateIsochrone(contoursMinutes.length === 0 ? null : { ...isochrone, contoursMinutes });
    },
    [updateIsochrone],
  );

  useEffect(() => {
    if (!token || !containerRef.current) return;
    const container = containerRef.current;
    let cancelled = false;
    let map: MapboxMap | undefined;

    void loadMapboxGl().then((mapboxgl) => {
      if (cancelled) return;
      const { center, zoom } = initialViewRef.current;
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container,
        style: MAP_STYLE,
        center: [center.longitude, center.latitude],
        zoom,
        attributionControl: false,
      });
      map.on("error", () => {
        // Tile/style errors are expected occasionally; avoid bubbling to the dev overlay.
      });
      map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "top-right");
      map.on("load", () => {
        if (cancelled || !map) return;
        map.addSource(RADIUS_SOURCE, { type: "geojson", data: EMPTY });
        map.addLayer({
          id: `${RADIUS_SOURCE}-fill`,
          type: "fill",
          source: RADIUS_SOURCE,
          paint: { "fill-color": "#4b90b8", "fill-opacity": 0.1 },
        });
        map.addLayer({
          id: `${RADIUS_SOURCE}-line`,
          type: "line",
          source: RADIUS_SOURCE,
          paint: { "line-color": "#4b90b8", "line-width": 1.5, "line-dasharray": [2, 2] },
        });
        map.addSource(ISO_SOURCE, { type: "geojson", data: EMPTY });
        map.addLayer({
          id: `${ISO_SOURCE}-fill`,
          type: "fill",
          source: ISO_SOURCE,
          paint: { "fill-color": "#4b90b8", "fill-opacity": 0.18 },
        });
        map.addLayer({
          id: `${ISO_SOURCE}-line`,
          type: "line",
          source: ISO_SOURCE,
          paint: {
            "line-color": ["interpolate", ["linear"], ["get", "contour"], 5, "#1e2b4d", 60, "#4b90b8"],
            "line-width": 1.5,
          },
        });
        applyLightPreset(map, lightPresetRef.current);
        map.on("style.load", () => {
          if (!cancelled && map) applyLightPreset(map, lightPresetRef.current);
        });
        mapRef.current = { map, mapboxgl };
        setIsReady(true);
      });
    });

    return () => {
      cancelled = true;
      markersRef.current = [];
      mapRef.current = null;
      setIsReady(false);
      map?.remove();
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current?.map;
    if (!isReady || !map || !MAP_SUPPORTS_3D) return;
    const syncFromMap = () => setIs3DView(map.getPitch() > 12);
    map.on("pitchend", syncFromMap);
    return () => {
      map.off("pitchend", syncFromMap);
    };
  }, [isReady]);

  function chooseLight(preset: LightPreset) {
    lightPresetRef.current = preset;
    setLightPreset(preset);
    const map = mapRef.current?.map;
    if (map) applyLightPreset(map, preset);
  }

  function toggle3DView() {
    const map = mapRef.current?.map;
    if (!map) return;
    const enable3D = map.getPitch() <= 12;

    if (enable3D) {
      const current = viewRef.current;
      const site = current.markers.find((marker) => marker.kind === "site");
      const focus = site ?? current.center;

      cameraBefore3DRef.current = {
        center: map.getCenter().toArray() as [number, number],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
      };

      map.easeTo({
        center: [focus.longitude, focus.latitude],
        zoom: Math.max(map.getZoom(), VIEW_3D_MIN_ZOOM),
        pitch: VIEW_3D_PITCH,
        bearing: 0,
        duration: 900,
      });
      setIs3DView(true);
      return;
    }

    const saved = cameraBefore3DRef.current;
    cameraBefore3DRef.current = null;
    if (saved) {
      map.easeTo({
        center: saved.center,
        zoom: saved.zoom,
        pitch: 0,
        bearing: saved.bearing,
        duration: 700,
      });
    } else {
      map.easeTo({ pitch: 0, bearing: 0, duration: 700 });
    }
    setIs3DView(false);
  }

  useEffect(() => {
    const map = mapRef.current?.map;
    const container = containerRef.current;
    if (!isReady || !map || !container) return;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [isReady]);

  useEffect(() => {
    const current = mapRef.current;
    if (!isReady || !current) return;
    const { map, mapboxgl } = current;

    for (const marker of markersRef.current) marker.remove();
    const ordered = [...view.markers].sort((a, b) => Number(a.kind === "site") - Number(b.kind === "site"));
    markersRef.current = ordered.map((item) => {
      const isSite = item.kind === "site";
      const color = markerColor(item, markerColors);
      const popup = new mapboxgl.Popup({ offset: isSite ? 24 : 16, closeButton: false }).setText(item.label);
      const marker = new mapboxgl.Marker(
        namedKinds.includes(markerGroupKey(item))
          ? { element: namedMarkerElement(color, item.label, isSite), anchor: "center" }
          : { color, scale: isSite ? 1.45 : 0.95 },
      )
        .setLngLat([item.longitude, item.latitude])
        .setPopup(popup)
        .addTo(map);
      marker.getElement().style.zIndex = isSite ? "4" : "1";
      if (isSite && onViewChangeRef.current) {
        marker.setDraggable(true);
        marker.on("dragend", () => {
          const { lng, lat } = marker.getLngLat();
          moveSitePinRef.current({ latitude: lat, longitude: lng });
        });
      }
      return marker;
    });

    const showRadius = Boolean(view.radiusMeters) && !view.isochrone;
    map.getSource<GeoJSONSource>(RADIUS_SOURCE)?.setData({
      type: "FeatureCollection",
      features: showRadius && view.radiusMeters ? [circlePolygon(view.center, view.radiusMeters)] : [],
    });

    const frameKey = JSON.stringify({
      markers: view.markers
        .filter((marker) => marker.kind !== "site")
        .map((marker) => [marker.kind, marker.label, marker.latitude, marker.longitude]),
      radiusMeters: view.radiusMeters ?? null,
      isochrone: view.isochrone ?? null,
      focus: view.focus ?? null,
      zoom: view.zoom,
    });
    if (framedRef.current === frameKey) return;
    framedRef.current = frameKey;

    if (view.focus) {
      map.flyTo({
        center: [view.focus.longitude, view.focus.latitude],
        zoom: 17,
        duration: 800,
      });
      const match = markersRef.current.find((marker) => {
        const point = marker.getLngLat();
        return (
          Math.abs(point.lat - view.focus!.latitude) < 0.00001 &&
          Math.abs(point.lng - view.focus!.longitude) < 0.00001
        );
      });
      match?.togglePopup();
      return;
    }

    if (view.isochrone) return;

    const points = [view.center, ...view.markers];
    if (points.length > 1 || showRadius) {
      const bounds = new mapboxgl.LngLatBounds();
      for (const point of points) bounds.extend([point.longitude, point.latitude]);
      if (showRadius && view.radiusMeters) {
        for (const [lng, lat] of circlePolygon(view.center, view.radiusMeters).geometry.coordinates[0]) {
          bounds.extend([lng, lat]);
        }
      }
      map.fitBounds(bounds, { padding: 56, maxZoom: view.zoom, duration: 800 });
    } else {
      map.flyTo({
        center: [view.center.longitude, view.center.latitude],
        zoom: view.zoom,
        duration: 800,
      });
    }
  }, [isReady, markerColors, namedKinds, view]);

  useEffect(() => {
    const current = mapRef.current;
    if (!isReady || !current) return;
    const spec = view.isochrone;
    const source = current.map.getSource<GeoJSONSource>(ISO_SOURCE);
    if (!source) return;
    if (!spec || !requestKey) {
      source.setData(EMPTY);
      return;
    }

    const requestId = ++isoRequestRef.current;
    let cancelled = false;
    current.map.flyTo({
      center: [view.center.longitude, view.center.latitude],
      duration: 700,
    });

    void loadIsochrone({
      latitude: view.center.latitude,
      longitude: view.center.longitude,
      profile: spec.profile,
      contoursMinutes: spec.contoursMinutes,
    })
      .then((collection) => {
        if (cancelled || requestId !== isoRequestRef.current) return;
        if (!collection) {
          setFailure({ key: requestKey, message: "Could not load the travel-time area." });
          setSettledKey(requestKey);
          return;
        }
        source.setData(collection as Parameters<GeoJSONSource["setData"]>[0]);
        const bounds = new current.mapboxgl.LngLatBounds();
        let hasPoint = false;
        for (const feature of collection.features) {
          if (extendBounds(bounds, feature.geometry)) hasPoint = true;
        }
        if (hasPoint) {
          current.map.fitBounds(bounds, { padding: 72, maxZoom: 14, duration: 800 });
        }
        setSettledKey(requestKey);
      })
      .catch(() => {
        if (!cancelled && requestId === isoRequestRef.current) {
          setFailure({ key: requestKey, message: "Could not load the travel-time area." });
          setSettledKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isReady, requestKey, view.center.latitude, view.center.longitude, view.isochrone]);

  if (!token) {
    return (
      <div className={cn("flex items-center justify-center bg-surface-container-low p-6 text-center text-xs text-slate", className)}>
        Set NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN to show the interactive map.
      </div>
    );
  }

  return (
    <div className={cn("relative h-full w-full", className)}>
      <div className="sitedecide-map h-full w-full" ref={containerRef} />
      {onViewChange ? (
        <div className="absolute top-3 left-3 z-10 flex w-[min(16rem,calc(100%-4.5rem))] flex-col gap-2">
          <MapControls isLoading={isLoading} onIsochroneChange={updateIsochrone} view={view} />
          <MapLegend
            colors={markerColors}
            onColorChange={onMarkerColorChange}
            namedKinds={namedKinds}
            onRemoveContour={removeContour}
            onRemoveKind={removeMarkerKind}
            onToggleNames={(kind) =>
              setNamedKinds((current) =>
                current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind],
              )
            }
            view={view}
          />
        </div>
      ) : null}
      {isReady ? (
        <div className="absolute right-3 bottom-8 z-10 flex flex-col items-end gap-2">
          <div
            aria-label="Time of day"
            className="flex overflow-hidden rounded-lg border border-primary/10 bg-white/95 shadow-level-1 backdrop-blur"
            role="group"
          >
            {LIGHT_PRESETS.map((preset) => (
              <button
                aria-pressed={lightPreset === preset.id}
                className={cn(
                  "px-2 py-1.5 text-[11px] font-semibold transition-colors",
                  lightPreset === preset.id
                    ? "bg-primary text-on-primary"
                    : "text-slate hover:bg-surface-container-low",
                )}
                key={preset.id}
                onClick={() => chooseLight(preset.id)}
                type="button"
              >
                {preset.label}
              </button>
            ))}
          </div>
          {MAP_SUPPORTS_3D ? (
            <button
              aria-pressed={is3DView}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border border-primary/10 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-primary shadow-level-1 backdrop-blur transition-colors hover:bg-surface-container-low",
                is3DView && "border-sky/30 bg-secondary-container/80 text-on-secondary-container",
              )}
              onClick={toggle3DView}
              title={is3DView ? "Return to flat map view" : "Tilt map to see buildings in 3D"}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                {is3DView ? "map" : "3d_rotation"}
              </span>
              {is3DView ? "2D map" : "3D view"}
            </button>
          ) : null}
        </div>
      ) : null}
      {isoError ? (
        <p className="absolute top-36 right-14 left-3 z-10 rounded-lg border border-error/20 bg-white/95 px-3 py-2 text-xs text-on-error-container shadow-level-1">
          {isoError}
        </p>
      ) : null}
    </div>
  );
}

function namedMarkerElement(color: string, label: string, prominent: boolean) {
  const root = document.createElement("div");
  root.style.position = "relative";
  root.style.width = "0";
  root.style.height = "0";
  root.style.zIndex = prominent ? "4" : "1";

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
  name.style.maxWidth = prominent ? "200px" : "140px";
  name.style.overflow = "hidden";
  name.style.textOverflow = "ellipsis";
  name.style.whiteSpace = "nowrap";
  name.style.padding = prominent ? "2px 6px" : "1px 4px";
  name.style.borderRadius = "6px";
  name.style.border = "1px solid rgba(30, 43, 77, 0.12)";
  name.style.background = "rgba(255, 255, 255, 0.95)";
  name.style.color = "#1e2b4d";
  name.style.fontSize = prominent ? "15px" : "11px";
  name.style.fontWeight = prominent ? "700" : "600";
  name.style.lineHeight = "1.3";
  name.style.pointerEvents = "none";

  root.append(dot, name);
  return root;
}

function applyLightPreset(map: MapboxMap, preset: LightPreset) {
  const configurable = map as MapboxMap & {
    setConfigProperty?: (importId: string, name: string, value: string | boolean) => void;
  };
  try {
    configurable.setConfigProperty?.("basemap", "lightPreset", preset);
    configurable.setConfigProperty?.("basemap", "showPointOfInterestLabels", false);
  } catch {
    // Style may not be ready yet; style.load handler will retry.
  }
}

function circlePolygon(center: MapView["center"], radiusMeters: number, steps = 64) {
  const coordinates: [number, number][] = [];
  const latRadians = (center.latitude * Math.PI) / 180;
  const dLat = radiusMeters / 111_320;
  const dLng = radiusMeters / (111_320 * Math.cos(latRadians));
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    coordinates.push([
      center.longitude + dLng * Math.cos(angle),
      center.latitude + dLat * Math.sin(angle),
    ]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Polygon" as const, coordinates: [coordinates] },
  };
}

function extendBounds(
  bounds: import("mapbox-gl").LngLatBounds,
  geometry: { type: string; coordinates: unknown },
) {
  const polygons: number[][][][] =
    geometry.type === "Polygon"
      ? [geometry.coordinates as number[][][]]
      : geometry.type === "MultiPolygon"
        ? (geometry.coordinates as number[][][][])
        : [];
  let extended = false;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const coord of ring) {
        bounds.extend([coord[0], coord[1]]);
        extended = true;
      }
    }
  }
  return extended;
}
