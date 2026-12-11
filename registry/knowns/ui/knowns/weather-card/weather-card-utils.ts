/** Pure helpers for WeatherCard: forecast defaults, unit conversion, morph text diff, digit pop-in diff, deterministic rain geometry, and keyboard tab navigation. */

export type WeatherSky = "clear" | "cloudy" | "rain" | "storm";
export type WeatherIconKind = "sun" | "cloud" | "rain" | "bolt";
export type WeatherUnit = "C" | "F";

export interface WeatherForecastDay {
  day: string;
  shortDay: string;
  icon: WeatherIconKind;
  sky: WeatherSky;
  condition: string;
  /** Temperature in degrees Celsius. */
  temp: number;
  /** Daily high in degrees Celsius. */
  high: number;
  /** Daily low in degrees Celsius. */
  low: number;
}

export const DEFAULT_WEATHER_DAYS: readonly WeatherForecastDay[] = [
  { day: "Monday", shortDay: "Mon", icon: "sun", sky: "clear", condition: "Sunny", temp: 24, high: 26, low: 17 },
  { day: "Tuesday", shortDay: "Tue", icon: "cloud", sky: "cloudy", condition: "Cloudy", temp: 19, high: 21, low: 14 },
  { day: "Wednesday", shortDay: "Wed", icon: "rain", sky: "rain", condition: "Light rain", temp: 16, high: 18, low: 12 },
  { day: "Thursday", shortDay: "Thu", icon: "bolt", sky: "storm", condition: "Thunderstorms", temp: 15, high: 17, low: 11 },
  { day: "Friday", shortDay: "Fri", icon: "sun", sky: "clear", condition: "Sunny", temp: 22, high: 25, low: 15 },
] as const;

export const WEATHER_SKIES: readonly WeatherSky[] = ["clear", "cloudy", "rain", "storm"] as const;

/** Clamp an index safely into [0, length - 1], returning 0 for empty lists or non-finite inputs. */
export function clampDayIndex(index: number, length: number): number {
  if (length <= 0 || !Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(length - 1, Math.trunc(index)));
}

/** Convert Celsius to the requested unit, rounded to the nearest whole degree. */
export function convertTemp(celsius: number, unit: WeatherUnit = "C"): number {
  if (!Number.isFinite(celsius)) return 0;
  return unit === "F" ? Math.round((celsius * 9) / 5 + 32) : Math.round(celsius);
}

/** Format a Celsius value for display with the degree sign. */
export function formatTemp(celsius: number, unit: WeatherUnit = "C"): string {
  return `${convertTemp(celsius, unit)}°`;
}

export interface TextMorphParts {
  prefix: string;
  prevMid: string;
  nextMid: string;
  suffix: string;
  changed: boolean;
}

/**
 * Split two strings into common prefix, changing middle, and common suffix so shared parts
 * (such as "day" across Monday -> Tuesday -> Wednesday) remain anchored while only the
 * differing substring cross-fades.
 */
export function diffMorphText(prev: string, next: string): TextMorphParts {
  if (prev === next) {
    return { prefix: next, prevMid: "", nextMid: "", suffix: "", changed: false };
  }
  const minLen = Math.min(prev.length, next.length);
  let prefixLen = 0;
  while (prefixLen < minLen && prev[prefixLen] === next[prefixLen]) {
    prefixLen += 1;
  }
  const prevRem = prev.slice(prefixLen);
  const nextRem = next.slice(prefixLen);
  const remMin = Math.min(prevRem.length, nextRem.length);
  let suffixLen = 0;
  while (
    suffixLen < remMin &&
    prevRem[prevRem.length - 1 - suffixLen] === nextRem[nextRem.length - 1 - suffixLen]
  ) {
    suffixLen += 1;
  }
  const prefix = next.slice(0, prefixLen);
  const suffix = suffixLen > 0 ? next.slice(next.length - suffixLen) : "";
  const prevMid = prev.slice(prefixLen, prev.length - suffixLen);
  const nextMid = next.slice(prefixLen, next.length - suffixLen);
  return { prefix, prevMid, nextMid, suffix, changed: true };
}

export interface DigitPopSlot {
  /** Position key in the rendered string. */
  index: number;
  char: string;
  changed: boolean;
  /** Stagger delay in ms (capped within house motion stagger bounds). */
  delayMs: number;
}

/**
 * Compare two numeric strings character by character so unchanged leading digits stay static
 * while changed digits pop in with a tight stagger on the trailing digits.
 */
export function diffDigits(prev: string, next: string, stepMs = 45): DigitPopSlot[] {
  const sameLength = prev.length === next.length;
  let changedRank = 0;
  return Array.from(next, (char, index) => {
    const changed = !sameLength || prev[index] !== char;
    const delayMs = changed ? Math.min(changedRank, 2) * stepMs : 0;
    if (changed) changedRank += 1;
    return { index, char, changed, delayMs };
  });
}

export interface RainStreak {
  leftPct: number;
  delaySec: number;
  heightPx: number;
}

/** Deterministic diagonal rain streak distribution so SSR and client renders match identically. */
export function rainStreaks(count: number, periodSec = 0.8): RainStreak[] {
  const n = Math.max(0, Math.trunc(count));
  return Array.from({ length: n }, (_, i) => {
    const leftPct = ((i * 37) % 100) + (i % 3) * 2;
    const phase = (i * 0.618) % 1;
    const delaySec = -Number((phase * periodSec).toFixed(3));
    const heightPx = 12 + ((i * 7) % 10);
    return { leftPct, delaySec, heightPx };
  });
}

/** Resolve the next tab index for horizontal roving-tabindex keyboard navigation. */
export function nextTabIndex(current: number, key: string, length: number): number | null {
  if (length <= 0) return null;
  const idx = clampDayIndex(current, length);
  if (key === "ArrowRight") return (idx + 1) % length;
  if (key === "ArrowLeft") return (idx - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}
