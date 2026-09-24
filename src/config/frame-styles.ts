import type {
  CurvesState,
  FrameStyleConfig,
  LogoShadowConfig,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
  TransformState,
} from "../types/index.ts";

export const BIQOLPO_GREEN = "#00C853";

export const FRAME_STYLES: FrameStyleConfig[] = [
  {
    id: "none",
    name: "None (Clean Photo)",
    description: "Original clean photograph without any decorative border or frame overlay",
    category: "official",
  },
  {
    id: "delivery-update",
    name: "Delivery Update (Official Green)",
    description: "Official Biqolpo green border with integrated white capsule badge box for logo",
    category: "official",
    primaryColor: BIQOLPO_GREEN,
  },
  {
    id: "customer-review",
    name: "Customer Review (Dual Badges)",
    description: "Official dual-badge frame with Biqolpo logo and vector Customer Review badge",
    category: "official",
    primaryColor: BIQOLPO_GREEN,
  },
  {
    id: "delivery-emerald",
    name: "Delivery Update (Deep Emerald)",
    description: "Deep luxury emerald green styling with white capsule badge box",
    category: "variations",
    primaryColor: "#059669",
  },
  {
    id: "delivery-white",
    name: "Delivery Update (Modern White)",
    description: "Crisp white border and capsule badge box for dark, colorful, or vibrant photos",
    category: "variations",
    primaryColor: "#FFFFFF",
  },
  {
    id: "delivery-midnight",
    name: "Delivery Update (Slate Midnight)",
    description: "Dark slate border with high-contrast white capsule badge box",
    category: "variations",
    primaryColor: "#1E293B",
  },
  {
    id: "delivery-double",
    name: "Delivery Update (Double Line)",
    description: "Double perimeter line in brand green with integrated capsule badge cutout",
    category: "variations",
    primaryColor: BIQOLPO_GREEN,
  },
  {
    id: "customer-review-emerald",
    name: "Customer Review (Deep Emerald)",
    description: "Deep luxury emerald green styling with dual capsule badge boxes",
    category: "variations",
    primaryColor: "#059669",
  },
  {
    id: "customer-review-white",
    name: "Customer Review (Modern White)",
    description: "Crisp white border and dual capsule badge boxes for colorful photos",
    category: "variations",
    primaryColor: "#FFFFFF",
  },
  {
    id: "customer-review-midnight",
    name: "Customer Review (Slate Midnight)",
    description: "Dark slate border with dual high-contrast capsule badge boxes",
    category: "variations",
    primaryColor: "#1E293B",
  },
  {
    id: "customer-review-double",
    name: "Customer Review (Double Line)",
    description: "Double perimeter line in brand green with dual capsule badge boxes",
    category: "variations",
    primaryColor: BIQOLPO_GREEN,
  },
  {
    id: "clean",
    name: "Clean Border",
    description: "Minimal single border with balanced spacing and refined aesthetic",
    category: "minimal",
  },
  {
    id: "double",
    name: "Double Border",
    description: "Outer thin perimeter line with inner hairline and harmonious margin",
    category: "minimal",
  },
  {
    id: "corner-accent",
    name: "Corner Accent",
    description: "Modern social card with geometric L-bracket corner marks",
    category: "minimal",
  },
  {
    id: "premium",
    name: "Premium Frame",
    description: "Layered luxury card treatment with refined nested border elements",
    category: "minimal",
  },
  {
    id: "offset",
    name: "Minimal Offset",
    description: "Contemporary editorial layout with asymmetric floating border lines",
    category: "minimal",
  },
];

export const LOGO_PATHS = {
  default: "/frames/biqolpo.png",
  white: "/frames/biqolpo-white.png",
};

export const DEFAULT_LOGO_SHADOW: Readonly<LogoShadowConfig> = Object.freeze({
  enabled: false,
  color: "#000000",
  blur: 14,
  offsetX: 0,
  offsetY: 4,
  opacity: 0.65,
});

export const DEFAULT_PHOTOCARD_SETTINGS: Readonly<PhotoCardSettings> = Object.freeze({
  frameStyle: "none", // clean by default as requested!
  badgePosition: "top-middle",
  customerReviewSwap: false,
  logoPlacement: "top-middle",
  frameMargin: 3.5, // 3.5% margin from edge
  frameStrokeWidth: 1.0, // 1.0x thickness multiplier
  logoScale: 0.28, // 28% of photo width
  logoOffsetX: 3.5, // 3.5% margin from edge
  logoOffsetY: 3.5, // 3.5% margin from edge
  useWhiteLogo: false,
  shadow: {
    enabled: false,
    color: "#000000",
    blur: 14,
    offsetX: 0,
    offsetY: 4,
    opacity: 0.65,
  },
  logoFreePos: null,
  reviewFreePos: null,
  logoRotation: 0,
  reviewRotation: 0,
});

export const DEFAULT_NORMALLOGO_SETTINGS: Readonly<NormalLogoSettings> = Object.freeze({
  placement: "right-bottom",
  freePosition: null, // null = preset corner placement
  logoScale: 0.26,
  offsetX: 3.5,
  offsetY: 3.5,
  useWhite: false,
  shadow: {
    enabled: false,
    color: "#000000",
    blur: 14,
    offsetX: 0,
    offsetY: 4,
    opacity: 0.65,
  },
});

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

export const ZOOM_MIN = 1.0;
export const ZOOM_MAX = 5.0;
export const ZOOM_STEP = 0.01;
