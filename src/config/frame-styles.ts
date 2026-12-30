import type {
  AspectRatioPreset,
  ColorPreset,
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
    primaryColor: "#FFFFFF",
  },
  {
    id: "double",
    name: "Double Border",
    description: "Outer thin perimeter line with inner hairline and harmonious margin",
    category: "minimal",
    primaryColor: "#E2E8F0",
  },
  {
    id: "corner-accent",
    name: "Corner Accent",
    description: "Modern social card with geometric L-bracket corner marks",
    category: "minimal",
    primaryColor: BIQOLPO_GREEN,
  },
  {
    id: "premium",
    name: "Premium Frame",
    description: "Layered luxury card treatment with refined nested border elements",
    category: "minimal",
    primaryColor: "#F59E0B",
  },
  {
    id: "offset",
    name: "Minimal Offset",
    description: "Contemporary editorial layout with asymmetric floating border lines",
    category: "minimal",
    primaryColor: "#06B6D4",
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
  useCustomLogo: false,
  customAccentColor: null,
  reviewBadgeText: "Customer Review",
  shadow: DEFAULT_LOGO_SHADOW,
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
  useCustomLogo: false,
  shadow: DEFAULT_LOGO_SHADOW,
});

export const BRAND_ACCENT_SWATCHES: ReadonlyArray<{ label: string; color: string }> = [
  { label: "Biqolpo Green", color: BIQOLPO_GREEN },
  { label: "Deep Emerald", color: "#059669" },
  { label: "Ocean Sky", color: "#0EA5E9" },
  { label: "Royal Indigo", color: "#6366F1" },
  { label: "Warm Amber", color: "#F59E0B" },
  { label: "Vivid Rose", color: "#EC4899" },
  { label: "Slate Dark", color: "#1E293B" },
  { label: "Pure White", color: "#FFFFFF" },
];

export const REVIEW_BADGE_QUICK_TEXTS: readonly string[] = [
  "Customer Review",
  "Delivered ✓",
  "New Arrival",
  "Verified Buyer",
  "গ্রাহক রিভিউ",
];

export const ASPECT_RATIO_PRESETS: ReadonlyArray<{
  id: AspectRatioPreset;
  label: string;
  sub: string;
  ratio: number | null;
}> = [
  { id: "original", label: "Original", sub: "Source", ratio: null },
  { id: "1:1", label: "1:1", sub: "Post", ratio: 1 },
  { id: "4:5", label: "4:5", sub: "Portrait", ratio: 4 / 5 },
  { id: "9:16", label: "9:16", sub: "Story", ratio: 9 / 16 },
  { id: "16:9", label: "16:9", sub: "Wide", ratio: 16 / 9 },
];

export const COLOR_PRESETS: ReadonlyArray<ColorPreset> = [
  {
    id: "natural",
    name: "Original",
    description: "Unedited photo",
    swatch: ["#64748b", "#cbd5e1"],
    adjustments: {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      tint: 0,
      shadows: 0,
      midtones: 0,
      highlights: 0,
    },
  },
  {
    id: "clean-product",
    name: "Clean Product",
    description: "Bright, crisp e-commerce look",
    swatch: ["#0ea5e9", "#f8fafc"],
    adjustments: {
      brightness: 8,
      contrast: 14,
      saturation: 6,
      warmth: -4,
      tint: 0,
      shadows: 18,
      midtones: 6,
      highlights: -10,
    },
  },
  {
    id: "warm-studio",
    name: "Warm Studio",
    description: "Golden inviting softbox tone",
    swatch: ["#f59e0b", "#fef3c7"],
    adjustments: {
      brightness: 4,
      contrast: 10,
      saturation: 10,
      warmth: 24,
      tint: 4,
      shadows: 12,
      midtones: 4,
      highlights: -6,
    },
  },
  {
    id: "crisp-daylight",
    name: "Crisp Daylight",
    description: "Airy cool highlight clarity",
    swatch: ["#38bdf8", "#e0f2fe"],
    adjustments: {
      brightness: 6,
      contrast: 18,
      saturation: 4,
      warmth: -14,
      tint: -2,
      shadows: 10,
      midtones: 2,
      highlights: -8,
    },
  },
  {
    id: "vibrant-social",
    name: "Vibrant Social",
    description: "Punchy colors built for feeds",
    swatch: ["#10b981", "#ec4899"],
    adjustments: {
      brightness: 4,
      contrast: 22,
      saturation: 28,
      warmth: 8,
      tint: 2,
      shadows: 14,
      midtones: 4,
      highlights: -12,
    },
  },
  {
    id: "matte-editorial",
    name: "Matte Editorial",
    description: "Soft lifted blacks & muted saturation",
    swatch: ["#334155", "#d6d3d1"],
    adjustments: {
      brightness: 2,
      contrast: -8,
      saturation: -18,
      warmth: 10,
      tint: 2,
      shadows: 24,
      midtones: 2,
      highlights: -16,
    },
    curves: {
      master: [
        { x: 0, y: 22 },
        { x: 64, y: 66 },
        { x: 192, y: 194 },
        { x: 255, y: 240 },
      ],
    },
  },
  {
    id: "bw-classic",
    name: "B&W Classic",
    description: "High-contrast monochrome studio",
    swatch: ["#0f172a", "#e2e8f0"],
    adjustments: {
      brightness: 2,
      contrast: 28,
      saturation: -100,
      warmth: 0,
      tint: 0,
      shadows: -8,
      midtones: 4,
      highlights: 6,
    },
  },
];

export function createDefaultPhotoCardSettings(): PhotoCardSettings {
  return {
    ...DEFAULT_PHOTOCARD_SETTINGS,
    shadow: { ...DEFAULT_LOGO_SHADOW },
    logoFreePos: null,
    reviewFreePos: null,
  };
}

export function createDefaultNormalLogoSettings(): NormalLogoSettings {
  return {
    ...DEFAULT_NORMALLOGO_SETTINGS,
    shadow: { ...DEFAULT_LOGO_SHADOW },
    freePosition: null,
  };
}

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
