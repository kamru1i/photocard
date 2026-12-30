import type {
  AppMode,
  EditorState,
  ExportFormat,
  ExportOptions,
  LogoAsset,
  PhotoGeometry,
  SourceImage,
} from "../types/index.ts";
import { calculatePhotoGeometry, calculatePreviewBackingDimensions } from "./geometry.ts";
import {
  applyColorPipelineToImageData,
  getColorPipelineTables,
  type ColorPipelineTables,
} from "../image/lut.ts";
import { renderDynamicFrame } from "./dynamic-frame-renderer.ts";
import { renderLogo } from "./logo-renderer.ts";
import { resetCanvasShadow } from "./canvas-utils.ts";

// Offscreen preview caches: raw photo layer (for 60fps Before/After compare) and color-adjusted layer
let cachedOriginalCanvas: HTMLCanvasElement | null = null;
let cachedPhotoCanvas: HTMLCanvasElement | null = null;
let cachedPhotoSource: SourceImage | null = null;
let cachedPhotoTables: ColorPipelineTables | null = null;
let cachedOriginalKey = "";
let cachedPhotoKey = "";

function clearPreviewPhotoCache(): void {
  cachedPhotoSource = null;
  cachedPhotoTables = null;
  cachedOriginalKey = "";
  cachedPhotoKey = "";
  if (cachedOriginalCanvas) {
    cachedOriginalCanvas.width = 0;
    cachedOriginalCanvas.height = 0;
  }
  if (cachedPhotoCanvas) {
    cachedPhotoCanvas.width = 0;
    cachedPhotoCanvas.height = 0;
  }
}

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

function getActiveLogo(
  state: EditorState,
  useWhite: boolean,
  useCustom: boolean
): LogoAsset {
  if (useCustom && state.customLogo && state.customLogo.loaded && state.customLogo.bitmap) {
    return state.customLogo;
  }
  return useWhite ? state.logos.white : state.logos.default;
}

/**
 * Draws the base photograph layer supporting original, smart cover crop, and blur-fill modes.
 */
function drawBasePhotoLayer(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  bitmap: ImageBitmap | HTMLImageElement,
  geometry: PhotoGeometry,
  targetW: number,
  targetH: number,
  scaleFactor: number
): void {
  const drawX = geometry.drawX * scaleFactor;
  const drawY = geometry.drawY * scaleFactor;
  const drawW = geometry.renderedWidth * scaleFactor;
  const drawH = geometry.renderedHeight * scaleFactor;

  if (
    geometry.fillMode === "blur-fill" &&
    geometry.coverWidth !== undefined &&
    geometry.coverHeight !== undefined &&
    geometry.coverDrawX !== undefined &&
    geometry.coverDrawY !== undefined
  ) {
    const padFactor = 1.06;
    const cw = geometry.coverWidth * scaleFactor * padFactor;
    const ch = geometry.coverHeight * scaleFactor * padFactor;
    const cx = (targetW - cw) / 2;
    const cy = (targetH - ch) / 2;

    ctx.save();
    const blurPx = Math.max(12, Math.round(Math.min(targetW, targetH) * 0.028));
    if ("filter" in ctx) {
      ctx.filter = `blur(${blurPx}px)`;
    }
    ctx.drawImage(bitmap, cx, cy, cw, ch);
    if ("filter" in ctx) {
      ctx.filter = "none";
    }
    ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.restore();

    // Crisp centered foreground photo with soft separation shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
    ctx.shadowBlur = Math.max(8, Math.round(Math.min(targetW, targetH) * 0.024));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, Math.round(Math.min(targetW, targetH) * 0.008));
    ctx.drawImage(bitmap, drawX, drawY, drawW, drawH);
    resetCanvasShadow(ctx);
    ctx.restore();
    return;
  }

  ctx.drawImage(bitmap, drawX, drawY, drawW, drawH);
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
    const logoAsset = getActiveLogo(
      state,
      state.photocard.useWhiteLogo,
      state.photocard.useCustomLogo
    );

    if (style !== "none") {
      renderDynamicFrame(ctx, targetWidth, targetHeight, style, {
        badgePosition: state.photocard.badgePosition,
        customerReviewSwap: state.photocard.customerReviewSwap,
        logoAsset,
        useWhiteLogo: state.photocard.useWhiteLogo,
        customAccentColor: state.photocard.customAccentColor,
        reviewBadgeText: state.photocard.reviewBadgeText,
        marginPercent: state.photocard.frameMargin,
        strokeMultiplier: state.photocard.frameStrokeWidth,
        badgeScale: state.photocard.logoScale,
        shadow: state.photocard.shadow,
        logoFreePos: state.photocard.logoFreePos,
        reviewFreePos: state.photocard.reviewFreePos,
        logoRotation: state.photocard.logoRotation,
        reviewRotation: state.photocard.reviewRotation,
      });
    }
  } else if (state.mode === "logo-only") {
    const logoAsset = getActiveLogo(
      state,
      state.normalLogo.useWhite,
      state.normalLogo.useCustomLogo
    );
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

function drawCompareOverlayPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  alignRight = false
): void {
  ctx.save();
  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 10;
  const pillW = metrics.width + padX * 2;
  const pillH = 24;
  const drawX = alignRight ? x - pillW : x;

  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(drawX, y, pillW, pillH, 999);
  } else {
    ctx.rect(drawX, y, pillW, pillH);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, drawX + pillW / 2, y + pillH / 2 + 0.5);
  ctx.restore();
}

function drawSnapGuides(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: EditorState
): void {
  const { verticalCenter, horizontalCenter } = state.snapGuides;
  if (!verticalCenter && !horizontalCenter) return;

  ctx.save();
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.shadowColor = "rgba(14, 165, 233, 0.65)";
  ctx.shadowBlur = 4;

  if (verticalCenter) {
    const cx = Math.round(width / 2) + 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.stroke();
  }

  if (horizontalCenter) {
    const cy = Math.round(height / 2) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();
  }

  resetCanvasShadow(ctx);
  ctx.restore();
}

/**
 * Renders the interactive preview canvas with cached photo layers, Before/After compare overlays,
 * and magnetic alignment snap guides. Compare overlays & snap guides never affect exports.
 */
export function renderPreview(state: EditorState, ctxRef: RenderContext): PhotoGeometry | null {
  const { previewCanvas, containerElement } = ctxRef;
  const ctx = previewCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const containerRect = containerElement.getBoundingClientRect();
  if (containerRect.width < 1 || containerRect.height < 1) {
    return null;
  }

  const dpr = window.devicePixelRatio || 1;
  const hasImage = Boolean(state.sourceImage && state.sourceImage.bitmap);

  const previewGeometry = hasImage && state.sourceImage
    ? calculatePhotoGeometry(
        state.sourceImage.width,
        state.sourceImage.height,
        state.transform,
        state.aspectRatio,
        state.fillMode
      )
    : null;

  const sourceW = previewGeometry ? previewGeometry.outputWidth : 1080;
  const sourceH = previewGeometry ? previewGeometry.outputHeight : 1080;

  const dims = calculatePreviewBackingDimensions(
    sourceW,
    sourceH,
    containerRect.width,
    containerRect.height,
    dpr
  );

  if (previewCanvas.width !== dims.width || previewCanvas.height !== dims.height) {
    previewCanvas.width = dims.width;
    previewCanvas.height = dims.height;
  }

  previewCanvas.style.width = `${dims.displayWidth}px`;
  previewCanvas.style.height = `${dims.displayHeight}px`;

  ctx.clearRect(0, 0, dims.width, dims.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!hasImage || !state.sourceImage || !previewGeometry) {
    clearPreviewPhotoCache();
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, dims.width, dims.height);
    renderBrandingLayer(ctx, state, dims.width, dims.height);
    return null;
  }

  const previewScale = dims.width / previewGeometry.outputWidth;
  const tables = getColorPipelineTables(state.adjustments, state.curves);
  const originalKey = `${state.aspectRatio}|${state.fillMode}|${dims.width}x${dims.height}|${previewGeometry.drawX.toFixed(2)},${previewGeometry.drawY.toFixed(2)},${previewGeometry.renderedWidth.toFixed(2)},${previewGeometry.renderedHeight.toFixed(2)}`;

  if (typeof document !== "undefined") {
    // 1. Ensure raw unadjusted preview buffer is cached (used for both color pass & Before/After compare)
    const canReuseOriginal =
      cachedOriginalCanvas !== null &&
      cachedPhotoSource === state.sourceImage &&
      cachedOriginalKey === originalKey;

    if (!canReuseOriginal) {
      if (!cachedOriginalCanvas) {
        cachedOriginalCanvas = document.createElement("canvas");
      }
      if (cachedOriginalCanvas.width !== dims.width || cachedOriginalCanvas.height !== dims.height) {
        cachedOriginalCanvas.width = dims.width;
        cachedOriginalCanvas.height = dims.height;
      }
      const origCtx = cachedOriginalCanvas.getContext("2d", { willReadFrequently: true });
      if (origCtx) {
        origCtx.clearRect(0, 0, dims.width, dims.height);
        origCtx.imageSmoothingEnabled = true;
        origCtx.imageSmoothingQuality = "high";
        drawBasePhotoLayer(
          origCtx,
          state.sourceImage.bitmap,
          previewGeometry,
          dims.width,
          dims.height,
          previewScale
        );
        cachedOriginalKey = originalKey;
        cachedPhotoKey = ""; // invalidate adjusted buffer
      }
    }

    // Hold Original mode skips color pipeline and branding completely
    if (state.compareMode === "hold-original" && cachedOriginalCanvas) {
      ctx.drawImage(cachedOriginalCanvas, 0, 0);
      drawCompareOverlayPill(ctx, "ORIGINAL", 14, 14, false);
      return previewGeometry;
    }

    // 2. Ensure adjusted preview buffer is cached
    const canReuseAdjusted =
      cachedPhotoCanvas !== null &&
      cachedPhotoSource === state.sourceImage &&
      cachedPhotoTables === tables &&
      cachedPhotoKey === originalKey;

    if (!canReuseAdjusted && cachedOriginalCanvas) {
      if (!cachedPhotoCanvas) {
        cachedPhotoCanvas = document.createElement("canvas");
      }
      if (cachedPhotoCanvas.width !== dims.width || cachedPhotoCanvas.height !== dims.height) {
        cachedPhotoCanvas.width = dims.width;
        cachedPhotoCanvas.height = dims.height;
      }
      const photoCtx = cachedPhotoCanvas.getContext("2d", { willReadFrequently: true });
      if (photoCtx) {
        photoCtx.clearRect(0, 0, dims.width, dims.height);
        photoCtx.drawImage(cachedOriginalCanvas, 0, 0);
        if (tables.hasAdjustments) {
          const imageData = photoCtx.getImageData(0, 0, dims.width, dims.height);
          applyColorPipelineToImageData(imageData, tables);
          photoCtx.putImageData(imageData, 0, 0);
        }
        cachedPhotoSource = state.sourceImage;
        cachedPhotoTables = tables;
        cachedPhotoKey = originalKey;
      }
    }

    if (cachedPhotoCanvas) {
      ctx.drawImage(cachedPhotoCanvas, 0, 0);
    }

    // 3. Draw branding layer on top of enhanced photo
    renderBrandingLayer(ctx, state, dims.width, dims.height);

    // 4. Split Before/After overlay (preview-only)
    if (state.compareMode === "split" && cachedOriginalCanvas) {
      const splitRatio = Math.max(0.05, Math.min(0.95, state.compareSplit / 100));
      const splitX = Math.round(dims.width * splitRatio);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, dims.height);
      ctx.clip();
      ctx.drawImage(cachedOriginalCanvas, 0, 0);
      ctx.restore();

      // Divider line & grab handle
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = Math.max(2, Math.round(dpr * 1.5));
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, dims.height);
      ctx.stroke();

      const handleR = Math.max(15, Math.round(16 * dpr));
      const handleY = Math.round(dims.height / 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath();
      ctx.arc(splitX, handleY, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      resetCanvasShadow(ctx);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.75, dpr * 1.25);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const arrowSpan = Math.round(handleR * 0.42);
      const arrowH = Math.round(handleR * 0.3);
      // Left chevron
      ctx.beginPath();
      ctx.moveTo(splitX - 2, handleY - arrowH);
      ctx.lineTo(splitX - arrowSpan - 2, handleY);
      ctx.lineTo(splitX - 2, handleY + arrowH);
      // Right chevron
      ctx.moveTo(splitX + 2, handleY - arrowH);
      ctx.lineTo(splitX + arrowSpan + 2, handleY);
      ctx.lineTo(splitX + 2, handleY + arrowH);
      ctx.stroke();
      ctx.restore();

      drawCompareOverlayPill(ctx, "BEFORE", 12, 12, false);
      drawCompareOverlayPill(ctx, "AFTER", dims.width - 12, 12, true);
    }

    // 5. Magnetic center snap guides (preview-only)
    drawSnapGuides(ctx, dims.width, dims.height, state);
  } else {
    drawBasePhotoLayer(
      ctx,
      state.sourceImage.bitmap,
      previewGeometry,
      dims.width,
      dims.height,
      previewScale
    );
    if (tables.hasAdjustments) {
      const imageData = ctx.getImageData(0, 0, dims.width, dims.height);
      applyColorPipelineToImageData(imageData, tables);
      ctx.putImageData(imageData, 0, 0);
    }
    renderBrandingLayer(ctx, state, dims.width, dims.height);
  }

  return previewGeometry;
}

/**
 * Extracts a downsampled ImageData snapshot for fast client-side histogram and auto-enhance analysis.
 */
export function extractPreviewImageData(
  state: EditorState,
  applyAdjustments = true,
  maxDim = 320
): ImageData | null {
  if (!state.sourceImage || !state.sourceImage.bitmap || typeof document === "undefined") {
    return null;
  }

  const geometry = calculatePhotoGeometry(
    state.sourceImage.width,
    state.sourceImage.height,
    state.transform,
    state.aspectRatio,
    state.fillMode
  );

  const scale = Math.min(1, maxDim / Math.max(geometry.outputWidth, geometry.outputHeight));
  const w = Math.max(1, Math.round(geometry.outputWidth * scale));
  const h = Math.max(1, Math.round(geometry.outputHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "medium";
  drawBasePhotoLayer(ctx, state.sourceImage.bitmap, geometry, w, h, scale);

  const imageData = ctx.getImageData(0, 0, w, h);
  if (applyAdjustments) {
    const tables = getColorPipelineTables(state.adjustments, state.curves);
    if (tables.hasAdjustments) {
      applyColorPipelineToImageData(imageData, tables);
    }
  }
  return imageData;
}

/**
 * Generates a small thumbnail data URL for the batch processing filmstrip.
 */
export function createThumbnailDataUrl(img: SourceImage, maxSize = 112): string {
  if (typeof document === "undefined") return "";
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img.bitmap, 0, 0, w, h);
  try {
    return canvas.toDataURL("image/jpeg", 0.78);
  } catch {
    return canvas.toDataURL("image/png");
  }
}

/**
 * Compiles and exports the composite image directly at full output resolution
 * (original dimensions, or preset aspect ratio dimensions). Never renders compare/snap overlays.
 */
export async function compileHighResolutionExport(
  state: EditorState,
  onProgress?: (msg: string) => void,
  exportOptions?: ExportOptions
): Promise<Blob> {
  if (!state.sourceImage || !state.sourceImage.bitmap) {
    throw new Error("Cannot export: please upload a photograph first.");
  }

  const format: ExportFormat = exportOptions?.format ?? "png";
  const quality = Math.max(0.1, Math.min(1.0, exportOptions?.quality ?? 0.95));
  const mimeType =
    format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  const formatLabel =
    format === "jpeg" ? "JPEG" : format === "webp" ? "WebP" : "lossless PNG";

  const geometry = calculatePhotoGeometry(
    state.sourceImage.width,
    state.sourceImage.height,
    state.transform,
    state.aspectRatio,
    state.fillMode
  );

  const width = geometry.outputWidth;
  const height = geometry.outputHeight;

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

  ctx.clearRect(0, 0, width, height);
  if (format === "jpeg") {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, width, height);
  }

  drawBasePhotoLayer(ctx, state.sourceImage.bitmap, geometry, width, height, 1);

  const tables = getColorPipelineTables(state.adjustments, state.curves);
  if (tables.hasAdjustments) {
    onProgress?.("Applying color and curve enhancements...");
    const imageData = ctx.getImageData(0, 0, width, height);
    applyColorPipelineToImageData(imageData, tables);
    ctx.putImageData(imageData, 0, 0);
  }

  onProgress?.("Compositing branding overlay layer...");
  renderBrandingLayer(ctx, state, width, height);

  onProgress?.(`Encoding ${formatLabel}...`);

  let blob: Blob | null = null;
  if ("convertToBlob" in canvas && typeof canvas.convertToBlob === "function") {
    blob = await canvas.convertToBlob({
      type: mimeType,
      quality: format === "png" ? undefined : quality,
    });
  } else if ("toBlob" in canvas && typeof (canvas as HTMLCanvasElement).toBlob === "function") {
    blob = await new Promise<Blob | null>((resolve) => {
      (canvas as HTMLCanvasElement).toBlob(
        (b) => resolve(b),
        mimeType,
        format === "png" ? undefined : quality
      );
    });
  }

  if (!blob) {
    throw new Error(`${formatLabel} encoding failed.`);
  }

  return blob;
}

/**
 * Compiles the current image as PNG and writes it directly to the system clipboard.
 */
export async function copyHighResolutionToClipboard(state: EditorState): Promise<void> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    throw new Error("Clipboard image copy is not supported in this browser. Please use Download instead.");
  }

  const pngBlob = await compileHighResolutionExport(state, undefined, {
    format: "png",
    quality: 1.0,
  });

  await navigator.clipboard.write([
    new ClipboardItem({
      "image/png": pngBlob,
    }),
  ]);
}

/**
 * Generates formatted filename:
 * - delivery-update-YYYYMMDD-HHmmss.<ext> for Delivery Update frame
 * - customer-review-YYYYMMDD-HHmmss.<ext> for Customer Review frame
 * - photocard-YYYYMMDD-HHmmss.<ext> for other photocard frames
 * - photo-logo-YYYYMMDD-HHmmss.<ext> for Normal Logo mode
 */
export function generateExportFilename(
  mode: AppMode = "photocard",
  state?: EditorState,
  format: ExportFormat = "png"
): string {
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
  } else if (state?.photocard.frameStyle.startsWith("customer-review")) {
    prefix = "customer-review";
  } else if (
    state?.photocard.frameStyle.startsWith("delivery-") ||
    state?.photocard.frameStyle === "delivery-update"
  ) {
    prefix = "delivery-update";
  }

  const ext = format === "jpeg" ? "jpg" : format === "webp" ? "webp" : "png";
  return `${prefix}-${yyyy}${mm}${dd}-${hh}${min}${ss}.${ext}`;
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
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
    URL.revokeObjectURL(url);
  }, 2000);
}
