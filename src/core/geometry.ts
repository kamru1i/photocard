import type {
  AspectRatioPreset,
  CanvasFillMode,
  PhotoGeometry,
  TransformState,
} from "../types/index.ts";

const ASPECT_RATIOS: Record<AspectRatioPreset, number | null> = {
  original: null,
  "1:1": 1,
  "4:5": 4 / 5,
  "9:16": 9 / 16,
  "16:9": 16 / 9,
};

/**
 * Clamps a numeric value between min and max.
 */
export function clamp(val: number, min: number, max: number): number {
  if (min > max) {
    const tmp = min;
    min = max;
    max = tmp;
  }
  return Math.min(Math.max(val, min), max);
}

/**
 * Calculates photo geometry for original or social aspect ratio presets
 * in either "cover" (smart crop without upscaling) or "blur-fill" (full image centered
 * over a blurred backdrop) mode.
 */
export function calculatePhotoGeometry(
  imageWidth: number,
  imageHeight: number,
  transform: TransformState,
  aspectRatio: AspectRatioPreset = "original",
  fillMode: CanvasFillMode = "cover"
): PhotoGeometry {
  const iw = Number.isFinite(imageWidth) && imageWidth > 0 ? imageWidth : 1080;
  const ih = Number.isFinite(imageHeight) && imageHeight > 0 ? imageHeight : 1080;
  const rawZoom = Number.isFinite(transform.zoom) ? transform.zoom : 1.0;
  const zoom = Math.max(1.0, rawZoom);
  const rawPanX = Number.isFinite(transform.panX) ? transform.panX : 0;
  const rawPanY = Number.isFinite(transform.panY) ? transform.panY : 0;

  const targetRatio = ASPECT_RATIOS[aspectRatio] ?? null;

  // Original aspect ratio preserves exact source dimensions
  if (targetRatio === null) {
    const ow = iw;
    const oh = ih;
    const renderedWidth = iw * zoom;
    const renderedHeight = ih * zoom;
    const maxPanX = Math.max(0, (renderedWidth - ow) / 2);
    const maxPanY = Math.max(0, (renderedHeight - oh) / 2);
    const clampedPanX = clamp(rawPanX, -maxPanX, maxPanX);
    const clampedPanY = clamp(rawPanY, -maxPanY, maxPanY);

    return {
      outputWidth: ow,
      outputHeight: oh,
      imageWidth: iw,
      imageHeight: ih,
      zoom,
      renderedWidth,
      renderedHeight,
      maxPanX,
      maxPanY,
      clampedPanX,
      clampedPanY,
      drawX: (ow - renderedWidth) / 2 + clampedPanX,
      drawY: (oh - renderedHeight) / 2 + clampedPanY,
      fillMode: "cover",
    };
  }

  const imageRatio = iw / ih;

  if (fillMode === "blur-fill") {
    // Smallest output rectangle with targetRatio containing (iw, ih), capped at 4096 max edge
    let ow: number;
    let oh: number;
    if (imageRatio > targetRatio) {
      ow = iw;
      oh = Math.round(iw / targetRatio);
    } else {
      oh = ih;
      ow = Math.round(ih * targetRatio);
    }

    const maxEdge = 4096;
    if (ow > maxEdge || oh > maxEdge) {
      if (ow >= oh) {
        ow = maxEdge;
        oh = Math.round(maxEdge / targetRatio);
      } else {
        oh = maxEdge;
        ow = Math.round(maxEdge * targetRatio);
      }
    }

    ow = Math.max(1, ow);
    oh = Math.max(1, oh);

    const containScale = Math.min(ow / iw, oh / ih);
    const renderedWidth = iw * containScale * zoom;
    const renderedHeight = ih * containScale * zoom;

    const maxPanX = Math.max(0, (renderedWidth - ow) / 2);
    const maxPanY = Math.max(0, (renderedHeight - oh) / 2);
    const clampedPanX = clamp(rawPanX, -maxPanX, maxPanX);
    const clampedPanY = clamp(rawPanY, -maxPanY, maxPanY);

    const coverScale = Math.max(ow / iw, oh / ih);
    const coverWidth = iw * coverScale;
    const coverHeight = ih * coverScale;

    return {
      outputWidth: ow,
      outputHeight: oh,
      imageWidth: iw,
      imageHeight: ih,
      zoom,
      renderedWidth,
      renderedHeight,
      maxPanX,
      maxPanY,
      clampedPanX,
      clampedPanY,
      drawX: (ow - renderedWidth) / 2 + clampedPanX,
      drawY: (oh - renderedHeight) / 2 + clampedPanY,
      fillMode: "blur-fill",
      coverDrawX: (ow - coverWidth) / 2,
      coverDrawY: (oh - coverHeight) / 2,
      coverWidth,
      coverHeight,
    };
  }

  // "cover" mode: largest targetRatio rectangle fitting inside (iw, ih) without upscaling
  let ow: number;
  let oh: number;
  if (imageRatio > targetRatio) {
    oh = ih;
    ow = Math.round(ih * targetRatio);
  } else {
    ow = iw;
    oh = Math.round(iw / targetRatio);
  }

  ow = Math.max(1, ow);
  oh = Math.max(1, oh);

  const baseScale = Math.max(ow / iw, oh / ih);
  const renderedWidth = iw * baseScale * zoom;
  const renderedHeight = ih * baseScale * zoom;

  const maxPanX = Math.max(0, (renderedWidth - ow) / 2);
  const maxPanY = Math.max(0, (renderedHeight - oh) / 2);
  const clampedPanX = clamp(rawPanX, -maxPanX, maxPanX);
  const clampedPanY = clamp(rawPanY, -maxPanY, maxPanY);

  return {
    outputWidth: ow,
    outputHeight: oh,
    imageWidth: iw,
    imageHeight: ih,
    zoom,
    renderedWidth,
    renderedHeight,
    maxPanX,
    maxPanY,
    clampedPanX,
    clampedPanY,
    drawX: (ow - renderedWidth) / 2 + clampedPanX,
    drawY: (oh - renderedHeight) / 2 + clampedPanY,
    fillMode: "cover",
  };
}

/**
 * Converts screen/pointer movement in CSS pixels to output-space delta.
 */
export function screenDeltaToOutputDelta(
  deltaScreenX: number,
  deltaScreenY: number,
  previewCssWidth: number,
  previewCssHeight: number,
  outputWidth: number,
  outputHeight: number
): { deltaOutputX: number; deltaOutputY: number } {
  if (previewCssWidth <= 0 || previewCssHeight <= 0 || outputWidth <= 0 || outputHeight <= 0) {
    return { deltaOutputX: deltaScreenX, deltaOutputY: deltaScreenY };
  }

  const scaleX = outputWidth / previewCssWidth;
  const scaleY = outputHeight / previewCssHeight;

  return {
    deltaOutputX: deltaScreenX * scaleX,
    deltaOutputY: deltaScreenY * scaleY,
  };
}

/**
 * Calculates responsive preview canvas backing dimensions preserving output aspect ratio
 * within a max display bounding box.
 */
export function calculatePreviewBackingDimensions(
  outputWidth: number,
  outputHeight: number,
  containerWidth: number,
  containerHeight: number,
  devicePixelRatio: number = 1
): { width: number; height: number; displayWidth: number; displayHeight: number } {
  const ow = Math.max(1, outputWidth);
  const oh = Math.max(1, outputHeight);
  const aspect = ow / oh;

  const maxW = Math.max(100, containerWidth);
  const maxH = Math.max(100, containerHeight);
  const containerAspect = maxW / maxH;

  let displayWidth: number;
  let displayHeight: number;

  if (containerAspect > aspect) {
    displayHeight = maxH;
    displayWidth = maxH * aspect;
  } else {
    displayWidth = maxW;
    displayHeight = maxW / aspect;
  }

  const dpr = Math.min(Math.max(1, devicePixelRatio), 2);
  const maxBackingDimension = 1400;

  let backingWidth = Math.round(displayWidth * dpr);
  let backingHeight = Math.round(displayHeight * dpr);

  if (backingWidth > maxBackingDimension || backingHeight > maxBackingDimension) {
    if (aspect >= 1) {
      backingWidth = maxBackingDimension;
      backingHeight = Math.round(maxBackingDimension / aspect);
    } else {
      backingHeight = maxBackingDimension;
      backingWidth = Math.round(maxBackingDimension * aspect);
    }
  }

  return {
    width: Math.max(1, backingWidth),
    height: Math.max(1, backingHeight),
    displayWidth: Math.round(displayWidth),
    displayHeight: Math.round(displayHeight),
  };
}
