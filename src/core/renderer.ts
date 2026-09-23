import type { AppMode, EditorState, PhotoGeometry } from "../types/index.ts";
import { calculatePhotoGeometry, calculatePreviewBackingDimensions } from "./geometry.ts";
import { applyColorPipelineToImageData, getColorPipelineTables } from "../image/lut.ts";
import { renderDynamicFrame } from "./dynamic-frame-renderer.ts";
import { renderLogo } from "./logo-renderer.ts";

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
 * Renders the branding layer (dynamic frame and/or logo) on top of the photo.
 * Strictly guarantees that no color adjustments or filters are applied to the branding.
 */
export function renderBrandingLayer(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  state: EditorState,
  targetWidth: number,
  targetHeight: number
): void {
  if (state.mode === "photocard") {
    const style = state.photocard.frameStyle;
    const logoAsset = state.photocard.useWhiteLogo ? state.logos.white : state.logos.default;

    if (style !== "none") {
      // 1. Render dynamic frame (badge boxes for delivery-update / customer-review are rendered here)
      renderDynamicFrame(ctx, targetWidth, targetHeight, style, {
        badgePosition: state.photocard.badgePosition,
        customerReviewSwap: state.photocard.customerReviewSwap,
        logoAsset,
        useWhiteLogo: state.photocard.useWhiteLogo,
        marginPercent: state.photocard.frameMargin,
        strokeMultiplier: state.photocard.frameStrokeWidth,
        badgeScale: state.photocard.logoScale,
      });

      // 2. For minimal frame designs (clean, double, corner-accent, premium, offset), render the independent logo layer
      if (!style.startsWith("delivery-") && style !== "delivery-update" && style !== "customer-review") {
        if (logoAsset && logoAsset.loaded && logoAsset.bitmap) {
          renderLogo({
            ctx,
            canvasWidth: targetWidth,
            canvasHeight: targetHeight,
            logo: logoAsset,
            placement: state.photocard.logoPlacement,
            scale: state.photocard.logoScale,
            offsetXPercent: state.photocard.frameMargin,
            offsetYPercent: state.photocard.frameMargin,
            shadow: state.photocard.shadow,
          });
        }
      }
    } else {
      // When frameStyle is "none", render logo if present
      if (logoAsset && logoAsset.loaded && logoAsset.bitmap) {
        renderLogo({
          ctx,
          canvasWidth: targetWidth,
          canvasHeight: targetHeight,
          logo: logoAsset,
          placement: state.photocard.logoPlacement,
          scale: state.photocard.logoScale,
          offsetXPercent: state.photocard.logoOffsetX,
          offsetYPercent: state.photocard.logoOffsetY,
          shadow: state.photocard.shadow,
        });
      }
    }
  } else if (state.mode === "logo-only") {
    // Normal Logo on Photo workflow (independent logo with free dragging & shadow controls)
    const logoAsset = state.normalLogo.useWhite ? state.logos.white : state.logos.default;
    if (logoAsset && logoAsset.loaded && logoAsset.bitmap) {
      renderLogo({
        ctx,
        canvasWidth: targetWidth,
        canvasHeight: targetHeight,
        logo: logoAsset,
        placement: state.normalLogo.placement,
        freePosition: state.normalLogo.freePosition,
        scale: state.normalLogo.logoScale,
        offsetXPercent: state.normalLogo.offsetX,
        offsetYPercent: state.normalLogo.offsetY,
        shadow: state.normalLogo.shadow,
      });
    }
  }
}

/**
 * Renders the interactive preview canvas with high performance and DPR awareness.
 * The photo aspect ratio strictly defines the canvas shape.
 */
export function renderPreview(state: EditorState, ctxRef: RenderContext): PhotoGeometry | null {
  const { previewCanvas, containerElement } = ctxRef;
  const ctx = previewCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const containerRect = containerElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  // Use uploaded photo dimensions if available; otherwise standard default
  const sourceW = state.sourceImage ? state.sourceImage.width : 1080;
  const sourceH = state.sourceImage ? state.sourceImage.height : 1080;

  // Calculate responsive dimensions preserving photo aspect ratio
  const dims = calculatePreviewBackingDimensions(
    sourceW,
    sourceH,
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

  let geometry: PhotoGeometry | null = null;

  if (state.sourceImage && state.sourceImage.bitmap) {
    geometry = calculatePhotoGeometry(
      state.sourceImage.width,
      state.sourceImage.height,
      state.transform
    );

    // Scale factor from original photo coordinates to preview canvas backing resolution
    const previewScale = dims.width / geometry.outputWidth;

    const pDrawX = geometry.drawX * previewScale;
    const pDrawY = geometry.drawY * previewScale;
    const pWidth = geometry.renderedWidth * previewScale;
    const pHeight = geometry.renderedHeight * previewScale;

    // Draw the photo
    ctx.drawImage(state.sourceImage.bitmap, pDrawX, pDrawY, pWidth, pHeight);

    // Apply photographic adjustments & RGB curves to the photo layer ONLY
    const tables = getColorPipelineTables(state.adjustments, state.curves);
    if (tables.hasAdjustments) {
      const imageData = ctx.getImageData(0, 0, dims.width, dims.height);
      applyColorPipelineToImageData(imageData, tables);
      ctx.putImageData(imageData, 0, 0);
    }
  } else {
    // Subtle backdrop placeholder pattern if no image yet
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, dims.width, dims.height);
  }

  // Draw branding layer (dynamic frame & logo) strictly on top without color modification
  renderBrandingLayer(ctx, state, dims.width, dims.height);

  return geometry;
}

/**
 * Compiles and exports the composite image directly at the uploaded photo's original pixel dimensions.
 * The uploaded photograph defines the final output canvas size.
 */
export async function compileHighResolutionExport(
  state: EditorState,
  onProgress?: (msg: string) => void
): Promise<Blob> {
  if (!state.sourceImage || !state.sourceImage.bitmap) {
    throw new Error("Cannot export: please upload a photograph first.");
  }

  const width = state.sourceImage.width;
  const height = state.sourceImage.height;

  onProgress?.(`Initializing compiler canvas (${width} × ${height} px)...`);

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

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  onProgress?.("Rendering master photo at full resolution...");

  // 1. Calculate photo geometry
  const geometry = calculatePhotoGeometry(width, height, state.transform);

  // 2. Clear canvas
  ctx.clearRect(0, 0, width, height);

  // 3. Draw original master photo at full resolution
  ctx.drawImage(
    state.sourceImage.bitmap,
    geometry.drawX,
    geometry.drawY,
    geometry.renderedWidth,
    geometry.renderedHeight
  );

  // 4. Apply deterministic color & curve adjustments to photo layer ONLY
  const tables = getColorPipelineTables(state.adjustments, state.curves);
  if (tables.hasAdjustments) {
    onProgress?.("Applying color and curve enhancements...");
    const imageData = ctx.getImageData(0, 0, width, height);
    applyColorPipelineToImageData(imageData, tables);
    ctx.putImageData(imageData, 0, 0);
  }

  onProgress?.("Compositing branding overlay layer...");

  // 5. Render dynamic frame and logo on top
  renderBrandingLayer(ctx, state, width, height);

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
 * Generates formatted filename:
 * - delivery-update-YYYYMMDD-HHmmss.png for Delivery Update frame
 * - customer-review-YYYYMMDD-HHmmss.png for Customer Review frame
 * - photocard-YYYYMMDD-HHmmss.png for other photocard frames
 * - photo-logo-YYYYMMDD-HHmmss.png for Normal Logo mode
 */
export function generateExportFilename(mode: AppMode = "photocard", state?: EditorState): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const hh = pad(now.getHours());
  const min = pad(now.getMinutes());
  const ss = pad(now.getSeconds());

  let prefix = "photocard";
  if (mode === "logo-only") {
    prefix = "photo-logo";
  } else if (state?.photocard.frameStyle === "customer-review") {
    prefix = "customer-review";
  } else if (state?.photocard.frameStyle.startsWith("delivery-") || state?.photocard.frameStyle === "delivery-update") {
    prefix = "delivery-update";
  }

  return `${prefix}-${yyyy}${mm}${dd}-${hh}${min}${ss}.png`;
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

  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 2000);
}
