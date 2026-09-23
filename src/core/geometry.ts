import type { PhotoGeometry, TransformState } from "../types/index.ts";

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
 * Calculates photo geometry where the uploaded photograph defines the output canvas dimensions.
 * The photo can be zoomed (>= 1.0) and panned smoothly within valid constraints.
 */
export function calculatePhotoGeometry(
  imageWidth: number,
  imageHeight: number,
  transform: TransformState
): PhotoGeometry {
  const iw = Number.isFinite(imageWidth) && imageWidth > 0 ? imageWidth : 1080;
  const ih = Number.isFinite(imageHeight) && imageHeight > 0 ? imageHeight : 1080;

  // The output dimensions are defined by the photo itself
  const ow = iw;
  const oh = ih;

  const rawZoom = Number.isFinite(transform.zoom) ? transform.zoom : 1.0;
  const zoom = Math.max(1.0, rawZoom);

  const renderedWidth = iw * zoom;
  const renderedHeight = ih * zoom;

  // Maximum allowable pan before exposing empty edges
  const maxPanX = Math.max(0, (renderedWidth - ow) / 2);
  const maxPanY = Math.max(0, (renderedHeight - oh) / 2);

  const rawPanX = Number.isFinite(transform.panX) ? transform.panX : 0;
  const rawPanY = Number.isFinite(transform.panY) ? transform.panY : 0;

  const clampedPanX = clamp(rawPanX, -maxPanX, maxPanX);
  const clampedPanY = clamp(rawPanY, -maxPanY, maxPanY);

  const drawX = (ow - renderedWidth) / 2 + clampedPanX;
  const drawY = (oh - renderedHeight) / 2 + clampedPanY;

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
    drawX,
    drawY,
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
 * Calculates responsive preview canvas backing dimensions preserving photo aspect ratio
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
    // Height constrained
    displayHeight = maxH;
    displayWidth = maxH * aspect;
  } else {
    // Width constrained
    displayWidth = maxW;
    displayHeight = maxW / aspect;
  }

  // Cap backing resolution for responsive 60fps interaction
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
