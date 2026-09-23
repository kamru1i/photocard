export interface FrameConfig {
  id: string;
  name: string;
  url: string;
  description?: string;
}

export interface FrameAsset {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  aspectRatio: number;
  bitmap: ImageBitmap | HTMLImageElement | null;
  loaded: boolean;
  loading: boolean;
  error: string | null;
}

export interface PhotoAdjustments {
  brightness: number; // -100 to 100 (default 0)
  contrast: number;   // -100 to 100 (default 0)
  saturation: number; // -100 to 100 (default 0)
  warmth: number;     // -100 to 100 (default 0, blue <-> amber)
  tint: number;       // -100 to 100 (default 0, green <-> magenta)
  shadows: number;    // -100 to 100 (default 0)
  midtones: number;   // -100 to 100 (default 0)
  highlights: number; // -100 to 100 (default 0)
}

export interface TransformState {
  zoom: number; // 1.0 to 5.0 (default 1.0)
  panX: number; // frame-space offset from center
  panY: number; // frame-space offset from center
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

export interface CoverGeometry {
  frameWidth: number;
  frameHeight: number;
  imageWidth: number;
  imageHeight: number;
  baseScale: number;
  zoom: number;
  totalScale: number;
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
  selectedFrameId: string;
  frames: Map<string, FrameAsset>;
  sourceImage: SourceImage | null;
  transform: TransformState;
  adjustments: PhotoAdjustments;
  isExporting: boolean;
  statusMessage: { text: string; type: "info" | "success" | "error" | "warning" } | null;
}
