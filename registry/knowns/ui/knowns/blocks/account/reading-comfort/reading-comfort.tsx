"use client";
/** @registry name="reading-comfort" type="block" title="Reading Comfort" description="Compact accessibility and reading comfort preferences widget for theme, 3-step font scale, and 75% to 150% page zoom, usable inline or inside a dialog with an SSR-safe localStorage hook." */

import { useCallback, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "@/registry/knowns/ui/knowns/button";
import { Card } from "@/registry/knowns/ui/knowns/card";
import { Dialog } from "@/registry/knowns/ui/knowns/dialog";
import { SegmentedControl, type SegmentedOption } from "@/registry/knowns/ui/knowns/segmented-control";
import { Separator } from "@/registry/knowns/ui/knowns/separator";
import { Slider } from "@/registry/knowns/ui/knowns/slider";
import {
  DEFAULT_READING_COMFORT,
  DEFAULT_READING_STORAGE_KEY,
  READING_ZOOM_MAX,
  READING_ZOOM_MIN,
  READING_ZOOM_STEP,
  clampReadingZoom,
  getReadingComfortStorageKey,
  getReadingComfortStyle,
  isDefaultReadingComfort,
  isReadingFontSize,
  isReadingTheme,
  parseReadingComfortSnapshot,
  type ReadingComfortSettings,
  type ReadingFontSize,
  type ReadingTheme,
} from "./reading-comfort-utils";

const SERVER_SNAPSHOT = "__kn_reading_comfort_server__";
const LOCAL_CHANGE_EVENT = "knowns:reading-comfort:change";

function readStorageSnapshot(key: string | null): string | null {
  if (key === null || typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getServerSnapshot(): string {
  return SERVER_SNAPSHOT;
}

function subscribeStorage(key: string | null, onStoreChange: () => void): () => void {
  if (key === null || typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === key) onStoreChange();
  };
  const handleLocal = (event: Event) => {
    const detail = (event as CustomEvent<{ key?: string }>).detail;
    if (!detail?.key || detail.key === key) onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(LOCAL_CHANGE_EVENT, handleLocal);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(LOCAL_CHANGE_EVENT, handleLocal);
  };
}

function writeStorageSnapshot(key: string | null, settings: ReadingComfortSettings): void {
  if (key === null || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(LOCAL_CHANGE_EVENT, { detail: { key } }));
  } catch {
    // Storage may be disabled in private browsing; fail silently without crashing.
  }
}

export interface UseReadingComfortOptions {
  /** Base localStorage key. Defaults to `"knowns.reading-comfort"`. */
  storageKey?: string;
  /** Optional user/workspace scope id; pass `null` while auth is loading to defer writes. */
  scopeId?: string | null;
  /** Baseline defaults used for initial state and Reset to defaults. */
  defaultSettings?: Partial<ReadingComfortSettings>;
}

/**
 * SSR-safe hook persisting reading comfort preferences (`theme`, `fontSize`,
 * `zoom`) in `localStorage` with cross-tab synchronization and scoped inline
 * CSS style output.
 */
export function useReadingComfort(options?: UseReadingComfortOptions) {
  const baseKey = options?.storageKey ?? DEFAULT_READING_STORAGE_KEY;
  const key = getReadingComfortStorageKey(options?.scopeId, baseKey);
  const baseline = useMemo<ReadingComfortSettings>(
    () => ({
      theme: options?.defaultSettings?.theme ?? DEFAULT_READING_COMFORT.theme,
      fontSize: options?.defaultSettings?.fontSize ?? DEFAULT_READING_COMFORT.fontSize,
      zoom:
        options?.defaultSettings?.zoom !== undefined
          ? clampReadingZoom(options.defaultSettings.zoom)
          : DEFAULT_READING_COMFORT.zoom,
    }),
    [
      options?.defaultSettings?.fontSize,
      options?.defaultSettings?.theme,
      options?.defaultSettings?.zoom,
    ],
  );

  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeStorage(key, onStoreChange),
    [key],
  );
  const getSnapshot = useCallback(() => readStorageSnapshot(key), [key]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isInitialized = snapshot !== SERVER_SNAPSHOT;

  const settings = useMemo(
    () =>
      snapshot === SERVER_SNAPSHOT
        ? baseline
        : parseReadingComfortSnapshot(snapshot, baseline),
    [snapshot, baseline],
  );

  const setSettings = useCallback(
    (next: ReadingComfortSettings) => {
      const normalized: ReadingComfortSettings = {
        theme: isReadingTheme(next.theme) ? next.theme : baseline.theme,
        fontSize: isReadingFontSize(next.fontSize) ? next.fontSize : baseline.fontSize,
        zoom: clampReadingZoom(next.zoom),
      };
      writeStorageSnapshot(key, normalized);
    },
    [baseline.fontSize, baseline.theme, key],
  );

  const setTheme = useCallback(
    (theme: ReadingTheme) => {
      const current = parseReadingComfortSnapshot(readStorageSnapshot(key), baseline);
      writeStorageSnapshot(key, { ...current, theme });
    },
    [baseline, key],
  );

  const setFontSize = useCallback(
    (fontSize: ReadingFontSize) => {
      const current = parseReadingComfortSnapshot(readStorageSnapshot(key), baseline);
      writeStorageSnapshot(key, { ...current, fontSize });
    },
    [baseline, key],
  );

  const setZoom = useCallback(
    (zoom: number) => {
      const current = parseReadingComfortSnapshot(readStorageSnapshot(key), baseline);
      writeStorageSnapshot(key, { ...current, zoom: clampReadingZoom(zoom) });
    },
    [baseline, key],
  );

  const reset = useCallback(() => {
    writeStorageSnapshot(key, baseline);
  }, [baseline, key]);

  const containerStyle: CSSProperties = useMemo(
    () => getReadingComfortStyle(settings),
    [settings],
  );

  const isDefault = isDefaultReadingComfort(settings, baseline);

  return {
    settings,
    containerStyle,
    isDefault,
    isInitialized,
    setTheme,
    setFontSize,
    setZoom,
    setSettings,
    reset,
  };
}

function SunIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.58 3.58l1.06 1.06M11.36 11.36l1.06 1.06M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.2 10.1A5.5 5.5 0 0 1 5.9 2.8a5.5 5.5 0 1 0 7.3 7.3Z" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2.75" width="12" height="8.25" rx="1.5" />
      <path d="M5.75 13.5h4.5M8 11v2.5" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7.5a5 5 0 1 1 1.46 3.54M3 3.75v3.75h3.75" />
    </svg>
  );
}

const THEME_OPTIONS: SegmentedOption[] = [
  { value: "light", label: "Light", icon: <SunIcon /> },
  { value: "dark", label: "Dark", icon: <MoonIcon /> },
  { value: "system", label: "System", icon: <MonitorIcon /> },
];

const FONT_SIZE_OPTIONS: SegmentedOption[] = [
  { value: "compact", label: "Compact", ariaLabel: "Compact font size (0.875x)" },
  { value: "default", label: "Default", ariaLabel: "Default font size (1x)" },
  { value: "comfortable", label: "Large", ariaLabel: "Comfortable font size (1.125x)" },
];

const ZOOM_MARKS = [
  { value: 75, label: "75%" },
  { value: 100, label: "100%" },
  { value: 125, label: "125%" },
  { value: 150, label: "150%" },
];

const FONT_SCALE_READOUT: Record<ReadingFontSize, string> = {
  compact: "0.875x",
  default: "1.0x",
  comfortable: "1.125x",
};

export interface ReadingComfortPanelProps {
  /** Controlled preference state. Omit to run uncontrolled from `defaultValue`. */
  value?: ReadingComfortSettings;
  /** Initial preference state when uncontrolled. */
  defaultValue?: Partial<ReadingComfortSettings>;
  /** Called whenever any preference changes or resets. */
  onValueChange?: (next: ReadingComfortSettings) => void;
  /** Optional focused callback when theme changes. */
  onThemeChange?: (theme: ReadingTheme) => void;
  /** Optional focused callback when font size changes. */
  onFontSizeChange?: (fontSize: ReadingFontSize) => void;
  /** Optional focused callback when zoom changes. */
  onZoomChange?: (zoom: number) => void;
  /** Optional callback when Reset to defaults is clicked. */
  onReset?: () => void;
  /** Show the Light / Dark / System theme selector. Defaults to `true`. */
  showTheme?: boolean;
  /** Show the Reset to defaults footer button. Defaults to `true`. */
  showReset?: boolean;
  /** Render inside a bordered Card surface. Set `false` when placed inside a Dialog. */
  framed?: boolean;
  /** Optional heading shown when `framed` is true. */
  title?: string;
  /** Optional description shown beneath `title` when `framed` is true. */
  description?: string;
  className?: string;
}

/**
 * Inline reading comfort preferences panel: theme selector, 3-step font scale,
 * 75% to 150% page zoom slider, and a reset action disabled cleanly at defaults.
 */
export function ReadingComfortPanel({
  value,
  defaultValue,
  onValueChange,
  onThemeChange,
  onFontSizeChange,
  onZoomChange,
  onReset,
  showTheme = true,
  showReset = true,
  framed = true,
  title = "Reading comfort",
  description = "Adjust surface theme, text scale, and page zoom.",
  className,
}: ReadingComfortPanelProps) {
  const baseline = useMemo<ReadingComfortSettings>(
    () => ({
      theme: defaultValue?.theme ?? DEFAULT_READING_COMFORT.theme,
      fontSize: defaultValue?.fontSize ?? DEFAULT_READING_COMFORT.fontSize,
      zoom:
        defaultValue?.zoom !== undefined
          ? clampReadingZoom(defaultValue.zoom)
          : DEFAULT_READING_COMFORT.zoom,
    }),
    [defaultValue?.fontSize, defaultValue?.theme, defaultValue?.zoom],
  );

  const [own, setOwn] = useState<ReadingComfortSettings>(baseline);
  const current = value ?? own;
  const atDefaults = isDefaultReadingComfort(current, DEFAULT_READING_COMFORT);

  const commit = (next: ReadingComfortSettings) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };

  const handleTheme = (nextTheme: string) => {
    if (!isReadingTheme(nextTheme)) return;
    const next = { ...current, theme: nextTheme };
    commit(next);
    onThemeChange?.(nextTheme);
  };

  const handleFontSize = (nextSize: string) => {
    if (!isReadingFontSize(nextSize)) return;
    const next = { ...current, fontSize: nextSize };
    commit(next);
    onFontSizeChange?.(nextSize);
  };

  const handleZoom = (nextZoom: number) => {
    const clamped = clampReadingZoom(nextZoom);
    const next = { ...current, zoom: clamped };
    commit(next);
    onZoomChange?.(clamped);
  };

  const handleReset = () => {
    commit(DEFAULT_READING_COMFORT);
    onReset?.();
  };

  const body = (
    <div className="flex flex-col gap-4">
      {showTheme ? (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="font-medium text-foreground">Appearance</span>
              <span className="text-[12px] text-muted-foreground capitalize">{current.theme}</span>
            </div>
            <SegmentedControl
              aria-label="Appearance theme"
              options={THEME_OPTIONS}
              value={current.theme}
              onValueChange={handleTheme}
              className="w-full"
            />
          </div>
          <Separator />
        </>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 text-[13px]">
          <span className="font-medium text-foreground">Font size</span>
          <span className="text-[12px] text-muted-foreground tabular-nums">
            {FONT_SCALE_READOUT[current.fontSize]}
          </span>
        </div>
        <SegmentedControl
          aria-label="Font size"
          options={FONT_SIZE_OPTIONS}
          value={current.fontSize}
          onValueChange={handleFontSize}
          className="w-full"
        />
      </div>

      <Separator />

      <Slider
        label="Page zoom"
        value={current.zoom}
        onValueChange={handleZoom}
        min={READING_ZOOM_MIN}
        max={READING_ZOOM_MAX}
        step={READING_ZOOM_STEP}
        marks={ZOOM_MARKS}
        formatValue={(v) => `${v}%`}
      />

      {showReset ? (
        <div className="flex items-center justify-end border-t border-border pt-3">
          <Button
            variant="ghost"
            size="sm"
            disabled={atDefaults}
            onClick={handleReset}
            icon={<ResetIcon />}
          >
            Reset to defaults
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (!framed) {
    return <div className={cn("w-full", className)}>{body}</div>;
  }

  return (
    <Card className={cn("flex w-full flex-col gap-4 p-5", className)}>
      <div className="flex flex-col gap-1">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
        {description ? (
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {body}
    </Card>
  );
}

export interface ReadingComfortDialogProps
  extends Omit<ReadingComfortPanelProps, "framed" | "showReset"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens as a bottom sheet on small mobile viewports. Defaults to `true`. */
  sheet?: boolean;
}

/**
 * Modal dialog wrapper around `ReadingComfortPanel` built on the native
 * `<dialog>` element with Escape close, focus trapping, and Reset/Done footer.
 */
export function ReadingComfortDialog({
  open,
  onOpenChange,
  value,
  defaultValue,
  onValueChange,
  onThemeChange,
  onFontSizeChange,
  onZoomChange,
  onReset,
  showTheme = true,
  title = "Reading comfort",
  description = "Customize appearance, text scale, and page zoom.",
  sheet = true,
  className,
}: ReadingComfortDialogProps) {
  const [own, setOwn] = useState<ReadingComfortSettings>(() => ({
    theme: defaultValue?.theme ?? DEFAULT_READING_COMFORT.theme,
    fontSize: defaultValue?.fontSize ?? DEFAULT_READING_COMFORT.fontSize,
    zoom:
      defaultValue?.zoom !== undefined
        ? clampReadingZoom(defaultValue.zoom)
        : DEFAULT_READING_COMFORT.zoom,
  }));
  const current = value ?? own;
  const atDefaults = isDefaultReadingComfort(current, DEFAULT_READING_COMFORT);

  const handleChange = (next: ReadingComfortSettings) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };

  const handleReset = () => {
    handleChange(DEFAULT_READING_COMFORT);
    onReset?.();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="sm"
      sheet={sheet}
      className={className}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={atDefaults}
            onClick={handleReset}
            icon={<ResetIcon />}
          >
            Reset to defaults
          </Button>
          <Button variant="primary" size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      }
    >
      <ReadingComfortPanel
        framed={false}
        showReset={false}
        showTheme={showTheme}
        value={current}
        onValueChange={handleChange}
        onThemeChange={onThemeChange}
        onFontSizeChange={onFontSizeChange}
        onZoomChange={onZoomChange}
      />
    </Dialog>
  );
}
