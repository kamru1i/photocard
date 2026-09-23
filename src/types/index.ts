export type AppMode = "delivery-update" | "customer-review" | "logo-only";

export type CurveChannel = "master" | "red" | "green" | "blue";

export interface CurvePoint {
  x: number; // 0 to 255
  y: number; // 0 to 255
}

export interface CurvesState {
  master: CurvePoint[];
  red: CurvePoint[];
  green: CurvePoint[];
  blue: CurvePoint[];
}

export type LogoSide = "left" | "right";

export interface LogoConfig {
  scale: number;       // 0.1 to 0.6 (fraction of photo width)
  side: LogoSide;      // "left" | "right"
  offsetX: number;     // margin offset
  offsetY: number;     // margin offset
  useWhite: boolean;   // default false (uses biqolpo.png)
}

export interface OverlayAsset {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  bitmap: ImageBitmap | HTMLImageElement | null;
  loaded: boolean;
  loading: boolean;
  error: string | null;
}

export interface PhotoAdjustments {
  brightness: number; // -100 to 100
  contrast: number;   // -100 to 100
  saturation: number; // -100 to 100
  warmth: number;     // -100 to 100
  tint: number;       // -100 to 100
  shadows: number;    // -100 to 100
  midtones: number;   // -100 to 100
  highlights: number; // -100 to 100
}

export interface TransformState {
  zoom: number; // 1.0 to 5.0
  panX: number; // logical pan offset relative to photo dimensions
  panY: number; // logical pan offset relative to photo dimensions
}

export interface SourceImage {
  bitmap: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  aspectRatio: number;
  filename: string;
  mimeType: string;
  objectUrl?: string;
}

export interface PhotoGeometry {
  outputWidth: number;
  outputHeight: number;
  imageWidth: number;
  imageHeight: number;
  zoom: number;
  renderedWidth: number;
  renderedHeight: number;
  maxPanX: number;
  maxPanY: number;
  clampedPanX: number;
  clampedPanY: number;
  drawX: number;
  drawY: number;
}

export interface EditorState {
  mode: AppMode;
  sourceImage: SourceImage | null;
  transform: TransformState;
  adjustments: PhotoAdjustments;
  curves: CurvesState;
  logo: LogoConfig;
  overlays: Map<string, OverlayAsset>;
  isExporting: boolean;
  statusMessage: { text: string; type: "info" | "success" | "error" | "warning" } | null;
}
