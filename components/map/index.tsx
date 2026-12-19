"use client";

import dynamic from "next/dynamic";
import type { LeafletMapProps } from "./LeafletMap";

/** Leaflet touches `window`, so it only ever renders in the browser. */
export const LiveMap = dynamic<LeafletMapProps>(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-frost" aria-label="Loading map" />,
});
export type { LeafletMapProps, MapLayers } from "./LeafletMap";
