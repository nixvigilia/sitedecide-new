"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import type { GeoJSONSource, Map as MapboxMap, MapMouseEvent, Marker } from "mapbox-gl";
import { useCallback, useEffect, useRef, useState } from "react";

import { loadBarangaysInCatchment, loadIsochrone, lookupPlace, searchNearbyEstablishments } from "@/app/actions/map";
import { sampleQuestions } from "@/lib/assessment/templates";
import { BarangayPanel } from "@/components/map/barangay-panel";
import { MapControls } from "@/components/map/map-controls";
import { MapLegend } from "@/components/map/map-legend";
import { NearbyCategoryPicker } from "@/components/map/nearby-category-picker";
import { loadMapboxGl } from "@/lib/mapbox/client";
import type { BarangayCatchment } from "@/lib/map/barangays";
import type { MarkerColors } from "@/lib/map/marker-colors";
import { contourColorExpression, DEFAULT_MARKER_COLORS } from "@/lib/map/marker-colors";
import {
  CANDIDATE_SITE_ZOOM,
  markerColor,
  markerGroupKey,
  placeSite,
  type Isochrone,
  type MapMarker,
  type MapView,
} from "@/lib/map/schema";
import type { IsoCountryCode } from "@/lib/map/countries";
import { formatDistance } from "@/lib/format";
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
const BARANGAY_SOURCE = "sitedecide-barangays";
type OverlayCollection = {
  features: Array<{ geometry?: { type: string; coordinates: unknown } | null }>;
};

const populationFormat = new Intl.NumberFormat("en");
const EMPTY = { type: "FeatureCollection" as const, features: [] };

type AnalysisMapProps = {
  view: MapView;
  markerColors?: MarkerColors;
  contourColors?: MarkerColors;
  className?: string;
  businessCategory?: string | null;
  /** Sends a sample question into the chat. The control is hidden when omitted. */
  onAsk?: (question: string) => void;
  askEnabled?: boolean;
  /** Blocks map edits while a chat reply is still generating. */
  editsLocked?: boolean;
  onViewChange?: (view: MapView) => void;
  onMarkerColorChange?: (group: string, color: string) => void;
  onContourColorChange?: (minute: number, color: string) => void;
  searchCountry?: IsoCountryCode | null;
};

export function AnalysisMap({
  view,
  markerColors = DEFAULT_MARKER_COLORS,
  contourColors = {},
  className,
  businessCategory = null,
  onAsk,
  askEnabled = true,
  editsLocked = false,
  onViewChange,
  onMarkerColorChange,
  onContourColorChange,
  searchCountry = null,
}: AnalysisMapProps) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ map: MapboxMap; mapboxgl: typeof import("mapbox-gl").default } | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const initialViewRef = useRef(view);
  const viewRef = useRef(view);
  const onViewChangeRef = useRef(onViewChange);
  const editsLockedRef = useRef(editsLocked);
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
  const [questionsOpen, setQuestionsOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(true);
  const [categoryStatus, setCategoryStatus] = useState<string | null>(null);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const questionsRef = useRef<HTMLDivElement>(null);
  const [hiddenNameKeys, setHiddenNameKeys] = useState<string[]>([]);
  const lightPresetRef = useRef<LightPreset>("day");
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [barangaysOpen, setBarangaysOpen] = useState(false);
  const [barangayColor, setBarangayColor] = useState("#1e2b4d");
  const [barangayNamesHidden, setBarangayNamesHidden] = useState(false);
  const [barangayResult, setBarangayResult] = useState<{
    key: string;
    summary: BarangayCatchment | null;
    failed: boolean;
  } | null>(null);
  const isoCollectionRef = useRef<OverlayCollection | null>(null);
  const requestKey = view.isochrone
    ? `${view.center.latitude},${view.center.longitude},${view.isochrone.profile},${view.isochrone.contoursMinutes.join(",")}`
    : null;
  const isLoading = requestKey !== null && settledKey !== requestKey;
  const isoError = failure?.key === requestKey ? failure.message : null;

  useEffect(() => {
    viewRef.current = view;
    onViewChangeRef.current = onViewChange;
    editsLockedRef.current = editsLocked;
  }, [editsLocked, onViewChange, view]);

  const moveSitePin = useCallback((point: MapView["center"]) => {
    const notify = onViewChangeRef.current;
    if (!notify || editsLockedRef.current) return;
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
  useEffect(() => {
    moveSitePinRef.current = moveSitePin;
  }, [moveSitePin]);

  const updateIsochrone = useCallback((isochrone: Isochrone | null) => {
    const notify = onViewChangeRef.current;
    if (!notify || editsLockedRef.current) return;
    const current = viewRef.current;
    if (!isochrone) {
      const next: MapView = { ...current };
      delete next.isochrone;
      notify(next);
      return;
    }
    const next: MapView = { ...current, isochrone };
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

  const updateRadius = useCallback((radiusMeters: number | null) => {
    const notify = onViewChangeRef.current;
    if (!notify || editsLockedRef.current) return;
    const current = viewRef.current;
    const next: MapView = { ...current };
    if (radiusMeters == null) {
      delete next.radiusMeters;
      setBarangaysOpen(false);
    } else next.radiusMeters = radiusMeters;
    notify(next);
  }, []);

  const patchMarkers = useCallback((next: MapMarker[], focus?: MapView["focus"]) => {
    const notify = onViewChangeRef.current;
    if (!notify || editsLockedRef.current) return;
    const current = viewRef.current;
    const view: MapView = { ...current, markers: next };
    if (focus) view.focus = focus;
    notify(view);
  }, []);

  const renameGroup = useCallback(
    (group: string, label: string) => {
      const name = label.trim().slice(0, 40);
      if (name.length < 2 || name.toLocaleLowerCase() === group) return;
      const current = viewRef.current;
      patchMarkers(
        current.markers.map((marker) =>
          markerGroupKey(marker) === group ? { ...marker, group: name } : marker,
        ),
      );
      setHiddenNameKeys((keys) => keys.map((key) => (key === group ? name.toLocaleLowerCase() : key)));
    },
    [patchMarkers],
  );

  const renameMarker = useCallback(
    (target: MapMarker, label: string) => {
      if (editsLockedRef.current) return;
      const name = label.trim().slice(0, 120);
      if (!name || name === target.label) return;
      const current = viewRef.current;
      const markers = current.markers.map((marker) =>
        sameMarker(marker, target) ? { ...marker, label: name } : marker,
      );
      const next: MapView = { ...current, markers };
      if (target.kind === "site") next.title = name;
      onViewChangeRef.current?.(next);
    },
    [],
  );

  const moveMarker = useCallback((target: MapMarker, point: MapView["center"]) => {
    if (editsLockedRef.current) return;
    const current = viewRef.current;
    onViewChangeRef.current?.({
      ...current,
      markers: current.markers.map((marker) =>
        sameMarker(marker, target) ? { ...marker, ...point } : marker,
      ),
    });
  }, []);

  const removeMarker = useCallback((target: MapMarker) => {
    if (editsLockedRef.current || target.kind === "site") return;
    const current = viewRef.current;
    onViewChangeRef.current?.({
      ...current,
      markers: current.markers.filter((marker) => !sameMarker(marker, target)),
    });
  }, []);

  const showCategory = useCallback((categoryId: string) => {
    const notify = onViewChangeRef.current;
    if (!notify || categoryBusy || editsLockedRef.current) return;
    const current = viewRef.current;
    const site = current.markers.find((marker) => marker.kind === "site");
    const center = site
      ? { latitude: site.latitude, longitude: site.longitude }
      : current.center;
    setCategoryBusy(true);
    setCategoryStatus("Searching…");
    void searchNearbyEstablishments({ ...center, category: categoryId })
      .then((result) => {
        if (!result.ok) {
          setCategoryStatus(result.message);
          return;
        }
        const latest = viewRef.current;
        const key = result.label.toLocaleLowerCase();
        const kept = latest.markers.filter(
          (marker) => marker.kind === "site" || markerGroupKey(marker) !== key,
        );
        const room = 50 - kept.length;
        const added: MapMarker[] = result.places.slice(0, Math.max(0, room)).map((place) => ({
          latitude: place.latitude,
          longitude: place.longitude,
          label: place.name,
          kind: "poi",
          group: result.label,
        }));
        notify({ ...latest, markers: [...kept, ...added] });
        setCategoryStatus(
          added.length === 0 ? `No ${result.label.toLocaleLowerCase()} nearby` : null,
        );
      })
      .catch(() => setCategoryStatus("Could not load nearby places."))
      .finally(() => setCategoryBusy(false));
  }, [categoryBusy]);

  const removeMarkerKind = useCallback((group: string) => {
    const notify = onViewChangeRef.current;
    if (!notify || editsLockedRef.current || group === "site") return;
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
          paint: { "fill-color": "#4b90b8", "fill-opacity": 0.22 },
        });
        map.addLayer({
          id: `${ISO_SOURCE}-line`,
          type: "line",
          source: ISO_SOURCE,
          paint: {
            "line-color": "#4b90b8",
            "line-width": 1.5,
          },
        });
        map.addSource(BARANGAY_SOURCE, { type: "geojson", data: EMPTY });
        map.addLayer({
          id: `${BARANGAY_SOURCE}-circle`,
          type: "circle",
          source: BARANGAY_SOURCE,
          paint: {
            "circle-radius": 4,
            "circle-color": "#1e2b4d",
            "circle-stroke-width": 1,
            "circle-stroke-color": "#ffffff",
          },
        });
        map.addLayer({
          id: `${BARANGAY_SOURCE}-label`,
          type: "symbol",
          source: BARANGAY_SOURCE,
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
            "text-size": 11,
            "text-offset": [0, 0.9],
            "text-anchor": "top",
            "text-allow-overlap": false,
            "text-optional": true,
          },
          paint: {
            "text-color": "#1e2b4d",
            "text-halo-color": "#ffffff",
            "text-halo-width": 1.2,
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

  useEffect(() => {
    if (!questionsOpen) return;
    function closeOnOutside(event: MouseEvent) {
      if (!questionsRef.current?.contains(event.target as Node)) setQuestionsOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [questionsOpen]);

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
      const popup = new mapboxgl.Popup({ offset: isSite ? 24 : 16, closeButton: true, closeOnClick: true }).setDOMContent(
        markerDetails(item, {
          onRename: editsLocked ? undefined : (label) => renameMarker(item, label),
          onRemove: editsLocked || isSite ? undefined : () => removeMarker(item),
        }),
      );
      const marker = new mapboxgl.Marker(
        !hiddenNameKeys.includes(markerGroupKey(item))
          ? { element: namedMarkerElement(color, item.label, isSite), anchor: "center" }
          : { color, scale: isSite ? 1.45 : 0.95 },
      )
        .setLngLat([item.longitude, item.latitude])
        .setPopup(popup)
        .addTo(map);
      marker.getElement().style.zIndex = isSite ? "4" : "1";
      if (isSite && onViewChangeRef.current && !editsLocked) {
        marker.setDraggable(true);
        marker.on("dragend", () => {
          const { lng, lat } = marker.getLngLat();
          const point = { latitude: lat, longitude: lng };
          if (isSite) moveSitePinRef.current(point);
          else moveMarker(item, point);
        });
      }
      return marker;
    });

    const showRadius = Boolean(view.radiusMeters);
    map.getSource<GeoJSONSource>(RADIUS_SOURCE)?.setData({
      type: "FeatureCollection",
      features: showRadius && view.radiusMeters ? [circlePolygon(view.center, view.radiusMeters)] : [],
    });

    const siteMarker = view.markers.find((marker) => marker.kind === "site");
    const frameKey = JSON.stringify({
      center: [view.center.latitude, view.center.longitude],
      site: siteMarker
        ? [siteMarker.latitude, siteMarker.longitude, siteMarker.label]
        : null,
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
        zoom: CANDIDATE_SITE_ZOOM,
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

    const extraMarkers = view.markers.filter((marker) => marker.kind !== "site");
    if (siteMarker && extraMarkers.length === 0 && !showRadius) {
      map.flyTo({
        center: [view.center.longitude, view.center.latitude],
        zoom: Math.max(view.zoom, CANDIDATE_SITE_ZOOM),
        duration: 800,
      });
      return;
    }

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
  }, [editsLocked, isReady, markerColors, hiddenNameKeys, moveMarker, removeMarker, renameMarker, view]);

  useEffect(() => {
    const current = mapRef.current;
    if (!isReady || !current) return;
    const spec = view.isochrone;
    const source = current.map.getSource<GeoJSONSource>(ISO_SOURCE);
    if (!source) return;
    if (!spec || !requestKey) {
      source.setData(EMPTY);
      isoCollectionRef.current = null;
      return;
    }

    const requestId = ++isoRequestRef.current;
    let cancelled = false;
    isoCollectionRef.current = null;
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
        isoCollectionRef.current = collection;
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

  useEffect(() => {
    const map = mapRef.current?.map;
    const minutes = view.isochrone?.contoursMinutes ?? [];
    if (!isReady || !map || minutes.length === 0) return;
    const expression = contourColorExpression(minutes, contourColors);
    if (!map.getLayer(`${ISO_SOURCE}-fill`)) return;
    map.setPaintProperty(`${ISO_SOURCE}-fill`, "fill-color", expression);
    map.setPaintProperty(`${ISO_SOURCE}-line`, "line-color", expression);
  }, [contourColors, isReady, view.isochrone?.contoursMinutes]);

  useEffect(() => {
    const current = mapRef.current;
    if (!isReady || !current || !view.isochrone || settledKey !== requestKey) return;
    const collection = isoCollectionRef.current;
    if (!collection) return;
    fitOverlays(current.map, current.mapboxgl, collection, view.center, view.radiusMeters);
  }, [isReady, requestKey, settledKey, view.center, view.isochrone, view.radiusMeters]);

  const barangayKey =
    searchCountry === "PH" && view.radiusMeters
      ? `${view.center.latitude},${view.center.longitude},${view.radiusMeters}`
      : null;

  useEffect(() => {
    if (!barangayKey || !view.radiusMeters) return;
    let cancelled = false;
    const radiusMeters = view.radiusMeters;
    void loadBarangaysInCatchment({
      latitude: view.center.latitude,
      longitude: view.center.longitude,
      radiusMeters,
    })
      .then((result) => {
        if (cancelled) return;
        setBarangayResult({ key: barangayKey, summary: result, failed: result == null });
      })
      .catch(() => {
        if (cancelled) return;
        setBarangayResult({ key: barangayKey, summary: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [barangayKey, view.center.latitude, view.center.longitude, view.radiusMeters]);

  const barangayReady = barangayResult?.key === barangayKey ? barangayResult : null;
  const barangaySummary = barangayKey ? (barangayReady?.summary ?? null) : null;
  const barangayFailed = Boolean(barangayKey && barangayReady?.failed);
  const barangayLoading = Boolean(barangayKey) && !barangayReady;

  useEffect(() => {
    const map = mapRef.current?.map;
    if (!isReady || !map) return;
    const source = map.getSource<GeoJSONSource>(BARANGAY_SOURCE);
    if (!source) return;
    const features =
      searchCountry === "PH" && barangaySummary
        ? barangaySummary.barangays.map((barangay) => ({
            type: "Feature" as const,
            properties: {
              name: barangay.name,
              city: barangay.city,
              province: barangay.province,
              population: barangay.population,
              distanceMeters: barangay.distanceMeters,
              censusYear: barangaySummary.censusYear,
            },
            geometry: { type: "Point" as const, coordinates: [barangay.longitude, barangay.latitude] },
          }))
        : [];
    source.setData({ type: "FeatureCollection", features });
  }, [barangaySummary, isReady, searchCountry]);

  useEffect(() => {
    const current = mapRef.current;
    if (!isReady || !current) return;
    const { map, mapboxgl } = current;
    const layer = `${BARANGAY_SOURCE}-circle`;
    if (!map.getLayer(layer)) return;

    const showDetails = (event: MapMouseEvent) => {
      const feature = event.features?.[0];
      const raw = feature && "properties" in feature ? feature.properties : undefined;
      if (!raw || typeof raw !== "object") return;
      const properties = raw as Record<string, unknown>;
      if (typeof properties.name !== "string") return;
      const coordinates = event.lngLat;
      const population = Number(properties.population);
      const distance = Number(properties.distanceMeters);
      const censusYear = Number(properties.censusYear);
      const place = [properties.city, properties.province].filter((part) => typeof part === "string" && part).join(", ");
      new mapboxgl.Popup({ offset: 12, closeButton: true, closeOnClick: true })
        .setLngLat(coordinates)
        .setDOMContent(
          placeDetails({
            title: properties.name,
            lines: [
              place || "Barangay",
              Number.isFinite(population) ? `Population ${populationFormat.format(population)}` : "",
              Number.isFinite(censusYear) ? `Census ${censusYear}` : "",
              Number.isFinite(distance) ? formatDistance(distance) + " from the site" : "",
            ],
          }),
        )
        .addTo(map);
    };
    const pointCursor = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const clearCursor = () => {
      map.getCanvas().style.cursor = "";
    };
    map.on("click", layer, showDetails);
    map.on("mouseenter", layer, pointCursor);
    map.on("mouseleave", layer, clearCursor);
    return () => {
      map.off("click", layer, showDetails);
      map.off("mouseenter", layer, pointCursor);
      map.off("mouseleave", layer, clearCursor);
    };
  }, [isReady]);

  useEffect(() => {
    const map = mapRef.current?.map;
    if (!isReady || !map?.getLayer(`${BARANGAY_SOURCE}-circle`)) return;
    map.setPaintProperty(`${BARANGAY_SOURCE}-circle`, "circle-color", barangayColor);
    map.setPaintProperty(`${BARANGAY_SOURCE}-label`, "text-color", barangayColor);
    map.setLayoutProperty(
      `${BARANGAY_SOURCE}-label`,
      "visibility",
      barangayNamesHidden ? "none" : "visible",
    );
  }, [barangayColor, barangayNamesHidden, isReady]);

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
      {editsLocked ? (
        <div
          className="pointer-events-none absolute inset-0 z-[5] bg-white/35"
          aria-hidden
        />
      ) : null}
      {onViewChange ? (
          <div className="absolute top-3 left-3 z-10 flex w-[min(19rem,calc(100%-4.5rem))] flex-col gap-2">
          {editsLocked ? (
            <div
              className="flex items-center gap-2 rounded-lg border border-primary/10 bg-white/95 px-2.5 py-2 text-[11px] font-semibold text-primary shadow-level-1"
              role="status"
            >
              <span className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
              Updating the map. Editing is paused until this reply finishes.
            </div>
          ) : null}
          {isLoading || barangayLoading ? (
            <div
              className="flex items-center gap-2 rounded-lg border border-primary/10 bg-white/95 px-2.5 py-2 text-[11px] font-semibold text-primary shadow-level-1"
              role="status"
            >
              <span className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
              {isLoading && barangayLoading
                ? "Loading the travel-time area and barangays…"
                : isLoading
                  ? "Loading the travel-time area…"
                  : "Loading barangays in this catchment…"}
            </div>
          ) : null}
          <button
            aria-expanded={toolsOpen}
            className="flex w-fit items-center gap-1 rounded-lg border border-primary/10 bg-white/95 px-2 py-1 text-[11px] font-semibold text-primary shadow-level-1 backdrop-blur hover:bg-surface-container-low"
            onClick={() => setToolsOpen((open) => !open)}
            type="button"
          >
            <span className="material-symbols-outlined text-[16px]">
              {toolsOpen ? "expand_less" : "expand_more"}
            </span>
            {toolsOpen ? "Hide map tools" : "Show map tools"}
          </button>
          {toolsOpen ? (
          <div className={cn("flex flex-col gap-2", editsLocked && "pointer-events-none opacity-45")}>
            <MapControls
              barangaysOpen={barangaysOpen}
              countryIsPhilippines={searchCountry === "PH"}
              disabled={editsLocked}
              isLoading={isLoading}
              onIsochroneChange={updateIsochrone}
              onRadiusChange={updateRadius}
              onToggleBarangays={() => setBarangaysOpen((open) => !open)}
              view={view}
            />
            <NearbyCategoryPicker
              busy={categoryBusy}
              disabled={editsLocked}
              onSelect={showCategory}
              status={categoryStatus}
            />
            <MapLegend
              barangay={
                searchCountry === "PH" && view.radiusMeters && barangaySummary
                  ? {
                      color: barangayColor,
                      namesHidden: barangayNamesHidden,
                      onColorChange: editsLocked ? undefined : setBarangayColor,
                      onToggleNames: editsLocked
                        ? undefined
                        : () => setBarangayNamesHidden((hidden) => !hidden),
                    }
                  : null
              }
              colors={markerColors}
              contourColors={contourColors}
              hiddenNameKeys={hiddenNameKeys}
              onColorChange={editsLocked ? undefined : onMarkerColorChange}
              onContourColorChange={editsLocked ? undefined : onContourColorChange}
              onRemoveContour={editsLocked ? undefined : removeContour}
              onRemoveKind={editsLocked ? undefined : removeMarkerKind}
              onRemoveRadius={editsLocked ? undefined : () => updateRadius(null)}
              onRenameGroup={editsLocked ? undefined : renameGroup}
              onToggleNames={
                editsLocked
                  ? undefined
                  : (key) =>
                      setHiddenNameKeys((current) =>
                        current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
                      )
              }
              view={view}
            />
          </div>
          ) : null}
        </div>
      ) : null}
      {barangaysOpen && searchCountry === "PH" && view.radiusMeters ? (
        <BarangayPanel
          className="absolute top-14 right-3 z-10"
          failed={barangayFailed}
          isLoading={barangayLoading}
          onClose={() => setBarangaysOpen(false)}
          onSelect={(latitude, longitude) => {
            mapRef.current?.map.flyTo({
              center: [longitude, latitude],
              zoom: Math.max(mapRef.current.map.getZoom(), 15),
              duration: 700,
            });
          }}
          summary={barangaySummary}
        />
      ) : null}
      {isReady ? (
        <div className="absolute right-3 bottom-8 z-10 flex flex-col items-end gap-2">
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
          {onAsk ? (
            <div className="relative" ref={questionsRef}>
              {questionsOpen ? (
                <div className="absolute right-0 bottom-full mb-2 flex h-[min(36rem,calc(100dvh-12rem))] w-[min(20rem,calc(100vw-3rem))] flex-col overflow-hidden rounded-lg border border-primary/10 bg-white/95 shadow-level-2 backdrop-blur">
                  <p className="shrink-0 border-b border-primary/8 px-3 py-2 text-[10px] font-semibold tracking-widest text-outline uppercase">
                    Sample questions
                  </p>
                  <div className="sample-questions-scroll min-h-0 flex-1 overflow-y-scroll overscroll-contain pr-1">
                    {sampleQuestions(businessCategory).map((item, index) => (
                      <button
                        className="flex w-full items-start gap-2 rounded-md px-2.5 py-1.5 text-left text-xs leading-snug text-primary hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                        disabled={!askEnabled}
                        key={item.id}
                        onClick={() => {
                          onAsk(item.question);
                          setQuestionsOpen(false);
                        }}
                        type="button"
                      >
                        <span className="w-5 shrink-0 tabular-nums text-outline">{index + 1}.</span>
                        <span>{item.question}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <button
                aria-expanded={questionsOpen}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border border-primary/10 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-primary shadow-level-1 backdrop-blur transition-colors hover:bg-surface-container-low",
                  questionsOpen && "border-sky/30 bg-secondary-container/80 text-on-secondary-container",
                )}
                onClick={() => setQuestionsOpen((open) => !open)}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">quiz</span>
                Sample questions
              </button>
            </div>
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

function sameMarker(a: MapMarker, b: MapMarker) {
  return (
    a.kind === b.kind &&
    a.label === b.label &&
    a.group === b.group &&
    a.latitude === b.latitude &&
    a.longitude === b.longitude
  );
}

function markerDetails(
  item: MapMarker,
  actions: { onRename?: (label: string) => void; onRemove?: () => void },
) {
  const kind =
    item.kind === "site" ? "Candidate site" : item.group?.trim() || (item.kind === "competitor" ? "Competitor" : "Nearby place");
  const root = placeDetails({
    title: item.label,
    lines: [kind, `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`],
  });
  if (actions.onRename || actions.onRemove) {
    const actionsRow = document.createElement("div");
    actionsRow.style.display = "flex";
    actionsRow.style.gap = "8px";
    actionsRow.style.marginTop = "8px";
    if (actions.onRename) {
      const rename = document.createElement("button");
      rename.type = "button";
      rename.textContent = "Rename";
      styleQuietButton(rename);
      rename.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const input = document.createElement("input");
        input.value = item.label;
        input.maxLength = 120;
        input.setAttribute("aria-label", "Place name");
        input.style.width = "100%";
        input.style.marginTop = "6px";
        input.style.border = "1px solid rgba(30, 43, 77, 0.2)";
        input.style.borderRadius = "6px";
        input.style.padding = "4px 6px";
        input.style.fontSize = "12px";
        input.addEventListener("keydown", (keyEvent) => {
          keyEvent.stopPropagation();
          if (keyEvent.key === "Enter") {
            keyEvent.preventDefault();
            actions.onRename?.(input.value);
          }
        });
        input.addEventListener("blur", () => actions.onRename?.(input.value));
        actionsRow.replaceWith(input);
        input.focus();
        input.select();
      });
      actionsRow.append(rename);
    }
    if (actions.onRemove) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      styleQuietButton(remove);
      remove.addEventListener("click", (event) => {
        event.preventDefault();
        actions.onRemove?.();
      });
      actionsRow.append(remove);
    }
    root.append(actionsRow);
  }
  return root;
}

function placeDetails({ title, lines }: { title: string; lines: string[] }) {
  const root = document.createElement("div");
  root.style.minWidth = "160px";
  root.style.maxWidth = "220px";
  const heading = document.createElement("p");
  heading.textContent = title;
  heading.style.margin = "0";
  heading.style.fontSize = "13px";
  heading.style.fontWeight = "700";
  heading.style.color = "#1e2b4d";
  root.append(heading);
  for (const line of lines) {
    if (!line) continue;
    const row = document.createElement("p");
    row.textContent = line;
    row.style.margin = "4px 0 0";
    row.style.fontSize = "11px";
    row.style.lineHeight = "1.35";
    row.style.color = "#475569";
    root.append(row);
  }
  return root;
}

function styleQuietButton(button: HTMLButtonElement) {
  button.style.border = "0";
  button.style.background = "transparent";
  button.style.padding = "0";
  button.style.color = "#1e2b4d";
  button.style.fontSize = "11px";
  button.style.fontWeight = "600";
  button.style.cursor = "pointer";
}

function namedMarkerElement(color: string, label: string, prominent: boolean) {
  const size = prominent ? 22 : 14;
  const root = document.createElement("button");
  root.type = "button";
  root.setAttribute("aria-label", label);
  root.style.position = "absolute";
  root.style.width = `${size}px`;
  root.style.height = `${size}px`;
  root.style.padding = "0";
  root.style.border = "0";
  root.style.background = "transparent";
  root.style.cursor = "pointer";
  root.style.zIndex = prominent ? "4" : "1";

  const dot = document.createElement("span");
  dot.style.position = "absolute";
  dot.style.left = "50%";
  dot.style.top = "50%";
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
  name.style.left = `${size + 4}px`;
  name.style.top = "50%";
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

function fitOverlays(
  map: MapboxMap,
  mapboxgl: typeof import("mapbox-gl").default,
  collection: OverlayCollection,
  center: MapView["center"],
  radiusMeters: number | undefined,
) {
  const bounds = new mapboxgl.LngLatBounds();
  let hasPoint = false;
  for (const feature of collection.features) {
    if (feature.geometry && extendBounds(bounds, feature.geometry)) hasPoint = true;
  }
  if (radiusMeters) {
    for (const [lng, lat] of circlePolygon(center, radiusMeters).geometry.coordinates[0]) {
      bounds.extend([lng, lat]);
      hasPoint = true;
    }
  }
  if (hasPoint) map.fitBounds(bounds, { padding: 72, maxZoom: 14, duration: 800 });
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
