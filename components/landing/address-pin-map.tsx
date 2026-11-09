"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import { useEffect, useRef, useState } from "react";

import { loadMapboxGl } from "@/lib/mapbox/client";

type AddressPinMapProps = {
  latitude: number | null;
  longitude: number | null;
  focusLatitude?: number | null;
  focusLongitude?: number | null;
  locateUser?: boolean;
  onPin: (latitude: number, longitude: number) => void;
};

export function AddressPinMap({
  latitude,
  longitude,
  focusLatitude = null,
  focusLongitude = null,
  locateUser = true,
  onPin,
}: AddressPinMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("mapbox-gl").Map | null>(null);
  const markerRef = useRef<import("mapbox-gl").Marker | null>(null);
  const onPinRef = useRef(onPin);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const initialPin = useRef({ latitude, longitude });

  useEffect(() => {
    onPinRef.current = onPin;
  }, [onPin]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !token) return;

    let cancelled = false;
    let observer: ResizeObserver | null = null;
    const start = initialPin.current;
    const hasPin = start.latitude !== null && start.longitude !== null;

    void loadMapboxGl()
      .then((mapboxgl) => {
        if (cancelled) return;
        mapboxgl.accessToken = token;
        const map = new mapboxgl.Map({
          container,
          style: "mapbox://styles/mapbox/light-v11",
          center: hasPin ? [start.longitude as number, start.latitude as number] : [0, 20],
          zoom: hasPin ? 15 : 1.4,
          attributionControl: false,
        });
        mapRef.current = map;
        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
        map.getCanvas().style.cursor = "crosshair";
        map.on("error", () => {
          if (!cancelled) setFailed(true);
        });
        map.on("load", () => {
          if (!cancelled) setReady(true);
        });
        map.on("click", (event) => {
          onPinRef.current(event.lngLat.lat, event.lngLat.lng);
        });

        if (!hasPin && locateUser && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              if (cancelled || markerRef.current) return;
              map.flyTo({
                center: [position.coords.longitude, position.coords.latitude],
                zoom: 12,
              });
            },
            () => undefined,
            { enableHighAccuracy: false, timeout: 4000, maximumAge: 300_000 },
          );
        }

        observer = new ResizeObserver(() => map.resize());
        observer.observe(container);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [locateUser, token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (latitude === null || longitude === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    let marker = markerRef.current;
    if (!marker) {
      void loadMapboxGl().then((mapboxgl) => {
        if (mapRef.current !== map || markerRef.current) return;
        markerRef.current = new mapboxgl.Marker({ color: "#3b66f5", draggable: true })
          .setLngLat([longitude, latitude])
          .addTo(map);
        markerRef.current.on("dragend", () => {
          const point = markerRef.current?.getLngLat();
          if (point) onPinRef.current(point.lat, point.lng);
        });
        map.flyTo({ center: [longitude, latitude], zoom: 15 });
      });
      return;
    }

    const current = marker.getLngLat();
    const shifted = Math.abs(current.lng - longitude) > 0.02 || Math.abs(current.lat - latitude) > 0.02;
    marker.setLngLat([longitude, latitude]);
    if (shifted) map.flyTo({ center: [longitude, latitude], zoom: Math.max(map.getZoom(), 14) });
  }, [latitude, longitude, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || markerRef.current) return;
    if (focusLatitude === null || focusLongitude === null) return;
    map.flyTo({ center: [focusLongitude, focusLatitude], zoom: 5 });
  }, [focusLatitude, focusLongitude, ready]);

  if (!token || failed) {
    return (
      <div className="flex h-72 items-center justify-center rounded-2xl bg-[#e8edf2] px-6 text-center text-[14px] text-[#475569]">
        The map is unavailable, so this address cannot be pinned right now.
      </div>
    );
  }

  return <div className="sitedecide-map h-72 w-full overflow-hidden rounded-2xl" ref={containerRef} />;
}
