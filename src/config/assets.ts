import type { CurvesState, LogoConfig, PhotoAdjustments, TransformState } from "../types/index.ts";

export interface ModeAssetConfig {
  id: string;
  name: string;
  url: string;
  fallbackUrl?: string;
  description: string;
}

export const MODE_ASSETS: Record<"delivery-update" | "customer-review", ModeAssetConfig> = {
  "delivery-update": {
    id: "delivery-update",
    name: "Delivery Update",
    url: "/frames/delivery-update.svg",
    fallbackUrl: "/frames/delivery update.png",
    description: "Verified delivery update card template",
  },
  "customer-review": {
    id: "customer-review",
    name: "Customer Review",
    url: "/frames/customer-review.svg",
    fallbackUrl: "/frames/customer review.png",
    description: "Customer rating and review proof template",
  },
};

export const LOGO_ASSETS = {
  default: {
    id: "biqolpo",
    name: "Biqolpo Logo",
    url: "/frames/biqolpo.png",
  },
  white: {
    id: "biqolpo-white",
    name: "Biqolpo White Logo",
    url: "/frames/biqolpo-white.png",
  },
};

export const DEFAULT_ADJUSTMENTS: Readonly<PhotoAdjustments> = Object.freeze({
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  tint: 0,
  shadows: 0,
  midtones: 0,
  highlights: 0,
});

export const DEFAULT_TRANSFORM: Readonly<TransformState> = Object.freeze({
  zoom: 1.0,
  panX: 0,
  panY: 0,
});

export function createDefaultCurves(): CurvesState {
  return {
    master: [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ],
    red: [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ],
    green: [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ],
    blue: [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ],
  };
}

export const DEFAULT_LOGO: Readonly<LogoConfig> = Object.freeze({
  scale: 0.28,
  side: "left",
  offsetX: 30,
  offsetY: 30,
  useWhite: false,
});

export const ZOOM_MIN = 1.0;
export const ZOOM_MAX = 5.0;
export const ZOOM_STEP = 0.01;
