export type Level = "ok" | "watch" | "danger";
export type HazardKey = "ice" | "temp" | "wind" | "gust" | "snow" | "visibility" | "rain";

export interface HazardForecast {
  key: HazardKey;
  label: string;
  worst: Level;
  /** One level per hour for the next 24 hours. */
  hours: Level[];
  peakAt: string | null;
  detail: string;
}

export interface AssetForecast {
  lat: number;
  lng: number;
  drill: boolean;
  times: string[];
  worst: Level;
  peakAt: string | null;
  hazards: HazardForecast[];
}
