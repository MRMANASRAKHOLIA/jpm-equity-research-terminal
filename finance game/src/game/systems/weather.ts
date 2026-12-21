import { create } from "zustand";
import type { WeatherKind } from "@/game/types";
import { dayOfWeek, hash01 } from "./clock";

export interface WeatherState {
  kind: WeatherKind;
  /** 0 (dry/clear) … 1 (heavy rain) */
  intensity: number;
  /** 0 (clear sky) … 1 (full cloud cover) */
  cloud: number;
  /** how wet the ground is, 0..1 (lerps toward intensity) */
  wetness: number;
  /** rolling wind, 0..1 */
  wind: number;
  /** deterministic hour bucket the current weather was derived from */
  bucket: string;
  setWeather: (patch: Partial<Omit<WeatherState, "setWeather">>) => void;
}

/**
 * Deterministic weather derived from day + 3-hour block, with a manual override
 * used by the debug handle / photo mode. The transition itself happens in the
 * world loop so wetness and clouds can ease in and out smoothly.
 */
export function deriveWeather(day: number, minutes: number): { kind: WeatherKind; intensity: number; cloud: number; wind: number } {
  const block = Math.floor(minutes / 180);
  const seed = hash01(`weather:${day}:${block}`);
  const dow = dayOfWeek(day);
  // A Monday-morning rain front, a mid-week clearance, then a wet Friday.
  const storyBias = day === 1 ? 0.1 : day === 5 ? 0.62 : 0.36;
  const chance = hash01(`weather-front:${day}`) * 0.45 + storyBias;
  if (seed > 1 - chance * 0.42) {
    return { kind: seed > 0.93 ? "rain" : "drizzle", intensity: seed > 0.93 ? 0.75 + (seed - 0.93) * 6 : 0.35, cloud: 0.88, wind: 0.45 + seed * 0.3 };
  }
  if (seed > 1 - chance * 0.75) {
    return { kind: "overcast", intensity: 0, cloud: 0.92, wind: 0.32 + seed * 0.2 };
  }
  if (seed > 0.34) {
    return { kind: "cloudy", intensity: 0, cloud: 0.5, wind: 0.22 + seed * 0.2 };
  }
  return { kind: "clear", intensity: 0, cloud: 0.08, wind: 0.1 + seed * 0.12 };
}

export function weatherLabel(kind: WeatherKind): string {
  switch (kind) {
    case "clear":
      return "Clear";
    case "cloudy":
      return "Partly cloudy";
    case "overcast":
      return "Overcast";
    case "drizzle":
      return "Light rain";
    case "rain":
      return "Heavy rain";
  }
}

export function weatherIcon(kind: WeatherKind): string {
  switch (kind) {
    case "clear":
      return "sun";
    case "cloudy":
      return "cloud-sun";
    case "overcast":
      return "cloud";
    case "drizzle":
    case "rain":
      return "cloud-rain";
  }
}

export const useWeather = create<WeatherState>((set) => ({
  kind: "clear",
  intensity: 0,
  cloud: 0.08,
  wetness: 0,
  wind: 0.15,
  bucket: "",
  setWeather: (patch) => set(patch),
}));

/** Simulated extra wetness for debug / tests. */
export function setWeatherOverride(kind: WeatherKind | null) {
  const map: Record<WeatherKind, { intensity: number; cloud: number; wind: number }> = {
    clear: { intensity: 0, cloud: 0.05, wind: 0.12 },
    cloudy: { intensity: 0, cloud: 0.5, wind: 0.24 },
    overcast: { intensity: 0, cloud: 0.94, wind: 0.38 },
    drizzle: { intensity: 0.4, cloud: 0.9, wind: 0.42 },
    rain: { intensity: 0.9, cloud: 0.98, wind: 0.62 },
  };
  if (!kind) {
    useWeather.setState({ bucket: "" });
    return;
  }
  useWeather.setState({ kind, bucket: "override", ...map[kind] });
}

export function isWet(kind: WeatherKind): boolean {
  return kind === "rain" || kind === "drizzle";
}

/** Global "is it currently dark outside" test used by window materials. */
export function nightFactorFor(minutes: number): number {
  const h = minutes / 60;
  if (h < 5) return 1;
  if (h < 7.5) return 1 - (h - 5) / 2.5;
  if (h < 17.5) return 0;
  if (h < 20) return (h - 17.5) / 2.5;
  return 1;
}
