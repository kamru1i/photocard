import type {
  CurvesState,
  FrameStyleConfig,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
  TransformState,
} from "../types/index.ts";

export const FRAME_STYLES: FrameStyleConfig[] = [
  {
    id: "clean",
    name: "Clean Border",
    description: "Elegant minimal border with balanced spacing and refined aesthetic",
  },
  {
    id: "double",
    name: "Double Border",
    description: "Outer thin perimeter line with inner hairline and harmonious margin",
  },
  {
    id: "corner-accent",
    name: "Corner Accent",
    description: "Modern social card with geometric L-bracket corner marks",
  },
  {
    id: "premium",
    name: "Premium Frame",
    description: "Layered luxury card treatment with refined nested border elements",
  },
  {
    id: "offset",
    name: "Minimal Offset",
    description: "Contemporary editorial layout with asymmetric floating border lines",
  },
];

export const LOGO_PATHS = {
  default: "/frames/biqolpo.png",
  white: "/frames/biqolpo-white.png",
};

export const DEFAULT_PHOTOCARD_SETTINGS: Readonly<PhotoCardSettings> = Object.freeze({
  frameStyle: "clean",
  logoPlacement: "left-bottom",
  logoScale: 0.26,        // 26% of photo width
  logoOffsetX: 3.5,       // 3.5% margin from edge
  logoOffsetY: 3.5,       // 3.5% margin from edge
  useWhiteLogo: false,
});

export const DEFAULT_NORMALLOGO_SETTINGS: Readonly<NormalLogoSettings> = Object.freeze({
  placement: "left",
  logoScale: 0.26,
  offsetX: 3.5,
  offsetY: 3.5,
  useWhite: false,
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
