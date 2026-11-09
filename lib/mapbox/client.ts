"use client";

import type mapboxgl from "mapbox-gl";

let loadPromise: Promise<typeof mapboxgl> | null = null;

/**
 * Load Mapbox GL with a same-origin worker.
 * Cross-origin worker scripts (including the Mapbox CDN) are rejected by the browser.
 */
export function loadMapboxGl(): Promise<typeof mapboxgl> {
  if (!loadPromise) {
    loadPromise = import("mapbox-gl").then((module) => {
      const mapbox = module.default;
      mapbox.workerClass = class MapboxGLWorker extends Worker {
        constructor() {
          super(new URL("mapbox-gl/dist/mapbox-gl-csp-worker.js", import.meta.url));
        }
      };
      return mapbox;
    });
  }
  return loadPromise;
}
