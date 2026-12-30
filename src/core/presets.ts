import type {
  AppMode,
  AspectRatioPreset,
  CanvasFillMode,
  CurvesState,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
  SavedUserPreset,
  ThemeMode,
} from "../types/index.ts";

const USER_PRESETS_KEY = "photocard.userPresets.v1";
const THEME_KEY = "photocard.theme.v1";
const MAX_SAVED_PRESETS = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidPreset(item: unknown): item is SavedUserPreset {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.createdAt === "number" &&
    (item.mode === "photocard" || item.mode === "logo-only") &&
    typeof item.aspectRatio === "string" &&
    typeof item.fillMode === "string" &&
    isRecord(item.adjustments) &&
    isRecord(item.curves) &&
    isRecord(item.photocard) &&
    isRecord(item.normalLogo)
  );
}

export function loadUserPresets(): SavedUserPreset[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(USER_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidPreset).slice(0, MAX_SAVED_PRESETS);
  } catch {
    return [];
  }
}

function persistPresets(presets: SavedUserPreset[]): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(presets.slice(0, MAX_SAVED_PRESETS)));
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

export interface SaveUserPresetPayload {
  mode: AppMode;
  aspectRatio: AspectRatioPreset;
  fillMode: CanvasFillMode;
  adjustments: PhotoAdjustments;
  curves: CurvesState;
  photocard: PhotoCardSettings;
  normalLogo: NormalLogoSettings;
}

export function saveUserPreset(name: string, snapshot: SaveUserPresetPayload): SavedUserPreset {
  const trimmedName = name.trim().slice(0, 32) || "Custom Preset";
  const newPreset: SavedUserPreset = {
    id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmedName,
    createdAt: Date.now(),
    mode: snapshot.mode,
    aspectRatio: snapshot.aspectRatio,
    fillMode: snapshot.fillMode,
    adjustments: { ...snapshot.adjustments },
    curves: {
      master: snapshot.curves.master.map((p) => ({ ...p })),
      red: snapshot.curves.red.map((p) => ({ ...p })),
      green: snapshot.curves.green.map((p) => ({ ...p })),
      blue: snapshot.curves.blue.map((p) => ({ ...p })),
    },
    photocard: {
      ...snapshot.photocard,
      shadow: { ...snapshot.photocard.shadow },
      logoFreePos: snapshot.photocard.logoFreePos ? { ...snapshot.photocard.logoFreePos } : null,
      reviewFreePos: snapshot.photocard.reviewFreePos ? { ...snapshot.photocard.reviewFreePos } : null,
    },
    normalLogo: {
      ...snapshot.normalLogo,
      shadow: { ...snapshot.normalLogo.shadow },
      freePosition: snapshot.normalLogo.freePosition ? { ...snapshot.normalLogo.freePosition } : null,
    },
  };

  const existing = loadUserPresets();
  const updated = [newPreset, ...existing].slice(0, MAX_SAVED_PRESETS);
  persistPresets(updated);
  return newPreset;
}

export function deleteUserPreset(id: string): SavedUserPreset[] {
  const updated = loadUserPresets().filter((p) => p.id !== id);
  persistPresets(updated);
  return updated;
}

export function loadSavedTheme(): ThemeMode {
  try {
    if (typeof localStorage === "undefined") return "dark";
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors gracefully
  }
}
