import type { CoverGeometry, TransformState } from "../types/index.ts";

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
 * Calculates cover geometry for an arbitrary image inside an arbitrary frame.
 * Completely aspect-ratio and orientation agnostic.
 */
export function calculateCoverGeometry(
  frameWidth: number,
  frameHeight: number,
  imageWidth: number,
  imageHeight: number,
  transform: TransformState
): CoverGeometry {
  // Defensive validation against zero, negative, or non-finite dimensions
  const fw = Number.isFinite(frameWidth) && frameWidth > 0 ? frameWidth : 1080;
  const fh = Number.isFinite(frameHeight) && frameHeight > 0 ? frameHeight : 1080;
  const iw = Number.isFinite(imageWidth) && imageWidth > 0 ? imageWidth : 1080;
  const ih = Number.isFinite(imageHeight) && imageHeight > 0 ? imageHeight : 1080;

  const rawZoom = Number.isFinite(transform.zoom) ? transform.zoom : 1.0;
  const zoom = Math.max(1.0, rawZoom);

  // Universal cover scale: guarantees image covers the frame completely
  const scaleX = fw / iw;
  const scaleY = fh / ih;
  const baseScale = Math.max(scaleX, scaleY);
  const totalScale = baseScale * zoom;

  const renderedWidth = iw * totalScale;
  const renderedHeight = ih * totalScale;

  // Maximum pan allowable in frame-space units before exposing an empty border
  const maxPanX = Math.max(0, (renderedWidth - fw) / 2);
  const maxPanY = Math.max(0, (renderedHeight - fh) / 2);

  const rawPanX = Number.isFinite(transform.panX) ? transform.panX : 0;
  const rawPanY = Number.isFinite(transform.panY) ? transform.panY : 0;

  const clampedPanX = clamp(rawPanX, -maxPanX, maxPanX);
  const clampedPanY = clamp(rawPanY, -maxPanY, maxPanY);

  // Position relative to frame origin (0, 0)
  const drawX = (fw - renderedWidth) / 2 + clampedPanX;
  const drawY = (fh - renderedHeight) / 2 + clampedPanY;

  return {
    frameWidth: fw,
    frameHeight: fh,
    imageWidth: iw,
    imageHeight: ih,
    baseScale,
    zoom,
    totalScale,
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
 * Converts screen/pointer movement in CSS pixels to frame-space delta.
 * Ensures 1:1 direct manipulation under the cursor regardless of preview scaling.
 */
export function screenDeltaToFrameDelta(
  deltaScreenX: number,
  deltaScreenY: number,
  previewCssWidth: number,
  previewCssHeight: number,
  frameWidth: number,
  frameHeight: number
): { deltaFrameX: number; deltaFrameY: number } {
  if (previewCssWidth <= 0 || previewCssHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) {
    return { deltaFrameX: deltaScreenX, deltaFrameY: deltaScreenY };
  }

  const scaleX = frameWidth / previewCssWidth;
  const scaleY = frameHeight / previewCssHeight;

  return {
    deltaFrameX: deltaScreenX * scaleX,
    deltaFrameY: deltaScreenY * scaleY,
  };
}

/**
 * Calculates responsive preview canvas backing dimensions preserving frame aspect ratio
 * within a max display bounding box.
 */
export function calculatePreviewBackingDimensions(
  frameWidth: number,
  frameHeight: number,
  containerWidth: number,
  containerHeight: number,
  devicePixelRatio: number = 1
): { width: number; height: number; displayWidth: number; displayHeight: number } {
  const fw = Math.max(1, frameWidth);
  const fh = Math.max(1, frameHeight);
  const frameAspect = fw / fh;

  const maxW = Math.max(100, containerWidth);
  const maxH = Math.max(100, containerHeight);
  const containerAspect = maxW / maxH;

  let displayWidth: number;
  let displayHeight: number;

  if (containerAspect > frameAspect) {
    // Height constrained
    displayHeight = maxH;
    displayWidth = maxH * frameAspect;
  } else {
    // Width constrained
    displayWidth = maxW;
    displayHeight = maxW / frameAspect;
  }

  // Cap backing resolution for responsive 60fps interaction (max ~1400px)
  const dpr = Math.min(Math.max(1, devicePixelRatio), 2);
  const maxBackingDimension = 1400;

  let backingWidth = Math.round(displayWidth * dpr);
  let backingHeight = Math.round(displayHeight * dpr);

  if (backingWidth > maxBackingDimension || backingHeight > maxBackingDimension) {
    if (frameAspect >= 1) {
      backingWidth = maxBackingDimension;
      backingHeight = Math.round(maxBackingDimension / frameAspect);
    } else {
      backingHeight = maxBackingDimension;
      backingWidth = Math.round(maxBackingDimension * frameAspect);
    }
  }

  return {
    width: Math.max(1, backingWidth),
    height: Math.max(1, backingHeight),
    displayWidth: Math.round(displayWidth),
    displayHeight: Math.round(displayHeight),
  };
}
