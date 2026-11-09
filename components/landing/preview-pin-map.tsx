"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import { useEffect, useRef, useState } from "react";

import { loadMapboxGl } from "@/lib/mapbox/client";

export type PreviewMapPlace = {
  name: string;
  latitude: number;
  longitude: number;
};

export function PreviewPinMap({
  latitude,
  longitude,
  label,
  nearby = [],
}: {
  latitude: number;
  longitude: number;
  label: string;
  nearby?: PreviewMapPlace[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  const nearbyKey = JSON.stringify(nearby.slice(0, 5));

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
          center: [longitude, latitude],
          zoom: 15,
          attributionControl: false,
        });
        const places = JSON.parse(nearbyKey) as PreviewMapPlace[];
        const bounds = new mapboxgl.LngLatBounds([longitude, latitude], [longitude, latitude]);
        for (const place of places) {
          bounds.extend([place.longitude, place.latitude]);
          markers.push(
            new mapboxgl.Marker({ color: "#0f172a", scale: 0.75 })
              .setLngLat([place.longitude, place.latitude])
              .setPopup(new mapboxgl.Popup({ offset: 16, closeButton: false }).setText(place.name))
              .addTo(map),
          );
        }
        const site = new mapboxgl.Marker({ color: "#3b66f5" }).setLngLat([longitude, latitude]).setPopup(
          new mapboxgl.Popup({ offset: 24, closeButton: false }).setText(label),
        );
        markers.push(site.addTo(map));
        if (places.length > 0) map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 0 });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      for (const marker of markers) marker.remove();
      map?.remove();
    };
  }, [label, latitude, longitude, nearbyKey, token]);

  if (!token || failed) {
    return (
      <div className="flex h-full min-h-64 items-center justify-center bg-[#e8edf2] px-6 text-center text-[14px] text-[#475569]">
        {label}
      </div>
    );
  }

  return <div className="sitedecide-map h-full min-h-64 w-full" ref={containerRef} />;
}
