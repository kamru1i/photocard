import type { CoverGeometry, EditorState } from "../types/index.ts";
import { calculateCoverGeometry, calculatePreviewBackingDimensions } from "./geometry.ts";
import { applyToneAdjustmentsToImageData, getToneTables } from "./lut.ts";

export interface RenderContext {
  previewCanvas: HTMLCanvasElement;
  containerElement: HTMLElement;
}

export class RenderScheduler {
  private scheduled = false;
  private currentToken = 0;
  private renderCallback: (token: number) => void;

  constructor(renderCallback: (token: number) => void) {
    this.renderCallback = renderCallback;
  }

  public requestRender(): void {
    if (this.scheduled) return;
    this.scheduled = true;

    requestAnimationFrame(() => {
      this.scheduled = false;
      this.currentToken++;
      this.renderCallback(this.currentToken);
    });
  }

  public getToken(): number {
    return this.currentToken;
  }
}

/**
 * Renders the interactive preview canvas with high performance and DPR awareness.
 */
export function renderPreview(state: EditorState, ctxRef: RenderContext): CoverGeometry | null {
  const { previewCanvas, containerElement } = ctxRef;
  const ctx = previewCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const frame = state.frames.get(state.selectedFrameId);
  if (!frame || !frame.loaded || !frame.bitmap) {
    // If no frame loaded, clear canvas
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    return null;
  }

  const containerRect = containerElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  // Calculate responsive dimensions preserving frame aspect ratio
  const dims = calculatePreviewBackingDimensions(
    frame.width,
    frame.height,
    containerRect.width,
    containerRect.height,
    dpr
  );

  // Update canvas backing resolution if changed
  if (previewCanvas.width !== dims.width || previewCanvas.height !== dims.height) {
    previewCanvas.width = dims.width;
    previewCanvas.height = dims.height;
  }

  // Update CSS display size
  previewCanvas.style.width = `${dims.displayWidth}px`;
  previewCanvas.style.height = `${dims.displayHeight}px`;

  // Clear canvas
  ctx.clearRect(0, 0, dims.width, dims.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Scale factor from native frame space to preview canvas backing space
  const previewScale = dims.width / frame.width;

  let geometry: CoverGeometry | null = null;

  // If a source photo is loaded, draw it under the frame
  if (state.sourceImage && state.sourceImage.bitmap) {
    geometry = calculateCoverGeometry(
      frame.width,
      frame.height,
      state.sourceImage.width,
      state.sourceImage.height,
      state.transform
    );

    // Map frame-space geometry to preview canvas coordinates
    const pDrawX = geometry.drawX * previewScale;
    const pDrawY = geometry.drawY * previewScale;
    const pWidth = geometry.renderedWidth * previewScale;
    const pHeight = geometry.renderedHeight * previewScale;

    // Draw the underlying photo
    ctx.drawImage(state.sourceImage.bitmap, pDrawX, pDrawY, pWidth, pHeight);

    // Apply photographic tone & color adjustments to the photo layer ONLY
    const tables = getToneTables(state.adjustments);
    if (tables.hasAdjustments) {
      const imageData = ctx.getImageData(0, 0, dims.width, dims.height);
      applyToneAdjustmentsToImageData(imageData, tables);
      ctx.putImageData(imageData, 0, 0);
    }
  } else {
    // Subtle backdrop placeholder pattern if no image yet
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, dims.width, dims.height);
  }

  // Draw the selected frame overlay on top — preserving 100% original frame alpha and branding
  ctx.drawImage(frame.bitmap, 0, 0, dims.width, dims.height);

  return geometry;
}

/**
 * Compiles and exports the composite image directly at the selected frame's native resolution.
 * Completely separate from the preview canvas. Never upscales preview pixels.
 */
export async function compileHighResolutionExport(
  state: EditorState,
  onProgress?: (msg: string) => void
): Promise<Blob> {
  const frame = state.frames.get(state.selectedFrameId);
  if (!frame || !frame.loaded || !frame.bitmap) {
    throw new Error("Cannot export: selected frame asset is not loaded.");
  }

  if (!state.sourceImage || !state.sourceImage.bitmap) {
    throw new Error("Cannot export: please upload a delivery photo first.");
  }

  onProgress?.("Initializing native compiler canvas...");

  // Use OffscreenCanvas if supported, otherwise create an unattached HTMLCanvasElement
  const width = frame.width;
  const height = frame.height;

  let canvas: HTMLCanvasElement | OffscreenCanvas;
  let ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;

  if (typeof OffscreenCanvas !== "undefined") {
    canvas = new OffscreenCanvas(width, height);
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  } else {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  }

  if (!ctx) {
    throw new Error("Failed to initialize canvas 2D rendering context.");
  }

  // Configure high-quality smoothing
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  onProgress?.("Rendering source image at native resolution...");

  // 1. Calculate the exact frame-space geometry
  const geometry = calculateCoverGeometry(
    frame.width,
    frame.height,
    state.sourceImage.width,
    state.sourceImage.height,
    state.transform
  );

  // 2. Clear canvas
  ctx.clearRect(0, 0, width, height);

  // 3. Draw original master photo at exact frame coordinates
  ctx.drawImage(
    state.sourceImage.bitmap,
    geometry.drawX,
    geometry.drawY,
    geometry.renderedWidth,
    geometry.renderedHeight
  );

  // 4. Apply deterministic photographic adjustments to the photo layer ONLY
  const tables = getToneTables(state.adjustments);
  if (tables.hasAdjustments) {
    onProgress?.("Applying photographic adjustments...");
    const imageData = ctx.getImageData(0, 0, width, height);
    applyToneAdjustmentsToImageData(imageData, tables);
    ctx.putImageData(imageData, 0, 0);
  }

  onProgress?.("Compositing transparent overlay frame...");

  // 5. Draw the selected frame at exact native 1:1 resolution on top
  ctx.drawImage(frame.bitmap, 0, 0, width, height);

  onProgress?.("Encoding lossless PNG...");

  // 6. Convert to lossless PNG blob
  let blob: Blob | null = null;
  if ("convertToBlob" in canvas && typeof canvas.convertToBlob === "function") {
    blob = await canvas.convertToBlob({ type: "image/png" });
  } else if ("toBlob" in canvas && typeof (canvas as HTMLCanvasElement).toBlob === "function") {
    blob = await new Promise<Blob | null>((resolve) => {
      (canvas as HTMLCanvasElement).toBlob((b) => resolve(b), "image/png");
    });
  }

  if (!blob) {
    throw new Error("Lossless PNG encoding failed.");
  }

  return blob;
}

/**
 * Generates formatted filename: delivery-update-YYYYMMDD-HHmmss.png
 */
export function generateExportFilename(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const hh = pad(now.getHours());
  const min = pad(now.getMinutes());
  const ss = pad(now.getSeconds());
  return `delivery-update-${yyyy}${mm}${dd}-${hh}${min}${ss}.png`;
}

/**
 * Triggers native browser download for a Blob and safely revokes the temporary Object URL.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();

  // Safely cleanup after download initiation
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 2000);
}
