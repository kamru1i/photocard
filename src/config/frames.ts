import type { FrameConfig, PhotoAdjustments, TransformState } from "../types/index.ts";

export const DEFAULT_FRAMES: FrameConfig[] = [
  {
    id: "frame1",
    name: "Frame 1 (Square)",
    url: (import.meta.env.VITE_FRAME1_URL as string | undefined) || "/frames/frame1.png",
    description: "2610 × 2610 • Branded Delivery Border",
  },
  {
    id: "frame2",
    name: "Frame 2 (Story / Portrait)",
    url: (import.meta.env.VITE_FRAME2_URL as string | undefined) || "/frames/frame2.png",
    description: "1080 × 1350 (4:5) • Delivery Status Badge",
  },
];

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

export const ZOOM_MIN = 1.0;
export const ZOOM_MAX = 5.0;
export const ZOOM_STEP = 0.01;
