/**
 * Pure defaults, bounds, storage parsing, and inline container style helpers
 * for ReadingComfortPanel, ReadingComfortDialog, and useReadingComfort.
 */

export type ReadingTheme = "light" | "dark" | "system";
export type ReadingFontSize = "compact" | "default" | "comfortable";

export interface ReadingComfortSettings {
  theme: ReadingTheme;
  fontSize: ReadingFontSize;
  zoom: number;
}

export const READING_THEMES: readonly ReadingTheme[] = ["light", "dark", "system"];
export const READING_FONT_SIZES: readonly ReadingFontSize[] = [
  "compact",
  "default",
  "comfortable",
];

export const READING_ZOOM_MIN = 75;
export const READING_ZOOM_MAX = 150;
export const READING_ZOOM_STEP = 5;

export const DEFAULT_READING_COMFORT: ReadingComfortSettings = {
  theme: "system",
  fontSize: "default",
  zoom: 100,
};

export const READING_FONT_SCALE: Record<ReadingFontSize, number> = {
  compact: 0.875,
  default: 1,
  comfortable: 1.125,
};

export const DEFAULT_READING_STORAGE_KEY = "knowns.reading-comfort";

export function isReadingTheme(value: unknown): value is ReadingTheme {
  return (READING_THEMES as readonly unknown[]).includes(value);
}

export function isReadingFontSize(value: unknown): value is ReadingFontSize {
  return (READING_FONT_SIZES as readonly unknown[]).includes(value);
}

/** Clamps page zoom to `[75, 150]` and snaps to the 5% step grid. */
export function clampReadingZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return DEFAULT_READING_COMFORT.zoom;
  const clamped = Math.min(READING_ZOOM_MAX, Math.max(READING_ZOOM_MIN, zoom));
  return Math.round(clamped / READING_ZOOM_STEP) * READING_ZOOM_STEP;
}

/** Numeric text scale multiplier: 0.875 (compact), 1 (default), or 1.125 (comfortable). */
export function getReadingFontScale(fontSize: ReadingFontSize): number {
  return READING_FONT_SCALE[fontSize];
}

/** True when all fields match the provided baseline (defaults to `DEFAULT_READING_COMFORT`). */
export function isDefaultReadingComfort(
  settings: ReadingComfortSettings,
  baseline: ReadingComfortSettings = DEFAULT_READING_COMFORT,
): boolean {
  return (
    settings.theme === baseline.theme &&
    settings.fontSize === baseline.fontSize &&
    settings.zoom === baseline.zoom
  );
}

/** Resolves a scoped storage key; returns `null` when `scopeId` is explicitly `null`. */
export function getReadingComfortStorageKey(
  scopeId?: string | null,
  baseKey = DEFAULT_READING_STORAGE_KEY,
): string | null {
  if (scopeId === null) return null;
  if (scopeId === undefined || scopeId === "") return baseKey;
  return `${baseKey}:${scopeId}`;
}

/** Safely parses a serialized localStorage payload into valid settings. */
export function parseReadingComfortSnapshot(
  snapshot: string | null,
  fallback: ReadingComfortSettings = DEFAULT_READING_COMFORT,
): ReadingComfortSettings {
  if (!snapshot) return fallback;
  try {
    const parsed = JSON.parse(snapshot) as Partial<ReadingComfortSettings>;
    return {
      theme: isReadingTheme(parsed.theme) ? parsed.theme : fallback.theme,
      fontSize: isReadingFontSize(parsed.fontSize) ? parsed.fontSize : fallback.fontSize,
      zoom:
        typeof parsed.zoom === "number" && Number.isFinite(parsed.zoom)
          ? clampReadingZoom(parsed.zoom)
          : fallback.zoom,
    };
  } catch {
    return fallback;
  }
}

/** Computes inline CSS properties (`fontSize` and `zoom`) for a scoped reading container. */
export function getReadingComfortStyle(
  settings: Pick<ReadingComfortSettings, "fontSize" | "zoom">,
): { fontSize?: string; zoom?: number } {
  const scale = getReadingFontScale(settings.fontSize);
  const zoom = clampReadingZoom(settings.zoom);
  return {
    fontSize: scale !== 1 ? `calc(1rem * ${scale})` : undefined,
    zoom: zoom !== 100 ? zoom / 100 : undefined,
  };
}
