export type AppMode = "photocard" | "logo-only";

export type FrameStyleId =
  | "none"
  | "delivery-update"
  | "customer-review"
  | "delivery-emerald"
  | "delivery-white"
  | "delivery-midnight"
  | "delivery-double"
  | "customer-review-emerald"
  | "customer-review-white"
  | "customer-review-midnight"
  | "customer-review-double"
  | "clean"
  | "double"
  | "corner-accent"
  | "premium"
  | "offset";

export type BadgePosition =
  | "top-middle"
  | "bottom-middle"
  | "left-middle"
  | "right-middle"
  | "left-top"
  | "right-top"
  | "left-bottom"
  | "right-bottom"
  | "center-top"
  | "center-bottom";

export type LogoPlacement = BadgePosition;

export type LogoSide = "left" | "right";

export interface FrameStyleConfig {
  id: FrameStyleId;
  name: string;
  description: string;
  category: "official" | "variations" | "minimal";
  primaryColor?: string;
}

export interface LogoShadowConfig {
  enabled: boolean;
  color: string;
  blur: number; // 0 to 40 px
  offsetX: number; // -20 to 20 px
  offsetY: number; // -20 to 20 px
  opacity: number; // 0.0 to 1.0
}

export interface LogoFreePosition {
  xPercent: number; // 0 to 100% of canvas width
  yPercent: number; // 0 to 100% of canvas height
}

export type ExportFormat = "png" | "jpeg" | "webp";

export interface ExportOptions {
  format: ExportFormat;
  quality: number; // 0.1 to 1.0 (for jpeg and webp)
}

export type SidebarTab = "frame" | "adjustments" | "curves";

export type AspectRatioPreset = "original" | "1:1" | "4:5" | "9:16" | "16:9";

export type CanvasFillMode = "cover" | "blur-fill";

export type CompareMode = "off" | "hold-original" | "split";

export type ThemeMode = "dark" | "light";

export interface SnapGuidesState {
  verticalCenter: boolean;
  horizontalCenter: boolean;
}

export interface BatchPhotoItem {
  id: string;
  image: SourceImage;
  thumbnailUrl: string;
}

export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxVal: number;
}

export interface ColorPreset {
  id: string;
  name: string;
  description: string;
  swatch: [string, string];
  adjustments: PhotoAdjustments;
  curves?: Partial<CurvesState>;
}

export interface PhotoCardSettings {
  frameStyle: FrameStyleId;
  badgePosition: BadgePosition;
  customerReviewSwap: boolean; // false: Logo on badgePosition & Review opposite; true: swapped
  logoPlacement: LogoPlacement;
  frameMargin: number; // margin/inset percentage of min(width, height) (1.0% to 12.0%)
  frameStrokeWidth: number; // stroke multiplier (0.5 to 2.5)
  logoScale: number; // proportional to photo width/badge scale (0.15 to 0.45)
  logoOffsetX: number; // margin offset percentage of min(width, height)
  logoOffsetY: number; // margin offset percentage of min(width, height)
  useWhiteLogo: boolean;
  useCustomLogo: boolean;
  customAccentColor: string | null; // null uses frame style default accent color
  reviewBadgeText: string; // customizable text for Customer Review badge capsule
  shadow: LogoShadowConfig;
  logoFreePos: LogoFreePosition | null; // free drag coordinate on canvas (null = perimeter preset)
  reviewFreePos: LogoFreePosition | null; // free drag coordinate for customer review badge
  logoRotation: number; // badge rotation in degrees (0, 90, 180, 270, etc.)
  reviewRotation: number; // review badge rotation in degrees
}

export interface NormalLogoSettings {
  placement: LogoPlacement | LogoSide;
  freePosition: LogoFreePosition | null; // null uses preset placement
  logoScale: number;
  offsetX: number;
  offsetY: number;
  useWhite: boolean;
  useCustomLogo: boolean;
  shadow: LogoShadowConfig;
}

export interface SavedUserPreset {
  id: string;
  name: string;
  createdAt: number;
  mode: AppMode;
  aspectRatio: AspectRatioPreset;
  fillMode: CanvasFillMode;
  adjustments: PhotoAdjustments;
  curves: CurvesState;
  photocard: PhotoCardSettings;
  normalLogo: NormalLogoSettings;
}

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

export interface PhotoAdjustments {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  warmth: number; // -100 to 100
  tint: number; // -100 to 100
  shadows: number; // -100 to 100
  midtones: number; // -100 to 100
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
  fillMode?: CanvasFillMode;
  coverDrawX?: number;
  coverDrawY?: number;
  coverWidth?: number;
  coverHeight?: number;
}

export interface LogoAsset {
  id?: string;
  name?: string;
  url?: string;
  bitmap: ImageBitmap | HTMLImageElement | null;
  width: number;
  height: number;
  loaded: boolean;
  loading?: boolean;
  error?: string | null;
}

export interface EditorState {
  mode: AppMode;
  sourceImage: SourceImage | null;
  aspectRatio: AspectRatioPreset;
  fillMode: CanvasFillMode;
  compareMode: CompareMode;
  compareSplit: number; // 0 to 100 percent
  transform: TransformState;
  adjustments: PhotoAdjustments;
  curves: CurvesState;
  photocard: PhotoCardSettings;
  normalLogo: NormalLogoSettings;
  logos: {
    default: LogoAsset;
    white: LogoAsset;
  };
  customLogo: LogoAsset | null;
  batchItems: BatchPhotoItem[];
  activeBatchId: string | null;
  snapGuides: SnapGuidesState;
  isExporting: boolean;
  statusMessage: { text: string; type: "info" | "success" | "error" | "warning" } | null;
}
