import type {
  LogoAsset,
  LogoFreePosition,
  LogoPlacement,
  LogoShadowConfig,
  LogoSide,
} from "../types/index.ts";
import { applyCanvasShadow, resetCanvasShadow } from "./canvas-utils.ts";

export interface RenderLogoParams {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  canvasWidth: number;
  canvasHeight: number;
  logo: LogoAsset;
  placement: LogoPlacement | LogoSide;
  freePosition?: LogoFreePosition | null;
  scale: number; // proportional to canvas width (e.g. 0.12 to 0.45)
  offsetXPercent: number; // percentage of min(canvasWidth, canvasHeight)
  offsetYPercent: number; // percentage of min(canvasWidth, canvasHeight)
  shadow?: LogoShadowConfig;
}

export interface LogoRenderBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Calculates exact rendered dimensions and position of the logo on canvas.
 */
export function calculateLogoBounds(
  canvasWidth: number,
  canvasHeight: number,
  logo: LogoAsset | null,
  scale: number,
  placement: LogoPlacement | LogoSide,
  freePosition: LogoFreePosition | null = null,
  offsetXPercent = 3.5,
  offsetYPercent = 3.5
): LogoRenderBounds {
  const intrinsicW = logo?.width || (logo?.bitmap as ImageBitmap)?.width || 5948;
  const intrinsicH = logo?.height || (logo?.bitmap as ImageBitmap)?.height || 1720;
  const aspect = intrinsicW > 0 && intrinsicH > 0 ? intrinsicW / intrinsicH : 3.458;

  const minDim = Math.min(canvasWidth, canvasHeight);

  // Proportional width relative to canvas width
  let logoW = Math.max(24, Math.round(canvasWidth * scale));
  let logoH = Math.round(logoW / aspect);

  // Safeguard: in panoramic aspect ratios, prevent logo from occupying too much vertical space
  const maxLogoH = Math.round(canvasHeight * 0.32);
  if (logoH > maxLogoH) {
    logoH = maxLogoH;
    logoW = Math.round(logoH * aspect);
  }

  // If user freely positioned the logo via canvas dragging
  if (freePosition) {
    const rawX = Math.round((freePosition.xPercent / 100) * canvasWidth - logoW / 2);
    const rawY = Math.round((freePosition.yPercent / 100) * canvasHeight - logoH / 2);

    const clampedX = Math.min(Math.max(0, rawX), Math.max(0, canvasWidth - logoW));
    const clampedY = Math.min(Math.max(0, rawY), Math.max(0, canvasHeight - logoH));

    return { x: clampedX, y: clampedY, width: logoW, height: logoH };
  }

  // Symmetric margins proportional to minDim
  const marginX = Math.round((offsetXPercent / 100) * minDim);
  const marginY = Math.round((offsetYPercent / 100) * minDim);

  let drawX: number;
  let drawY: number;

  switch (placement) {
    case "top-middle":
    case "center-top":
      drawX = Math.round((canvasWidth - logoW) / 2);
      drawY = marginY;
      break;

    case "bottom-middle":
    case "center-bottom":
      drawX = Math.round((canvasWidth - logoW) / 2);
      drawY = canvasHeight - logoH - marginY;
      break;

    case "left-middle":
      drawX = marginX;
      drawY = Math.round((canvasHeight - logoH) / 2);
      break;

    case "right-middle":
      drawX = canvasWidth - logoW - marginX;
      drawY = Math.round((canvasHeight - logoH) / 2);
      break;

    case "left-top":
      drawX = marginX;
      drawY = marginY;
      break;

    case "right-top":
      drawX = canvasWidth - logoW - marginX;
      drawY = marginY;
      break;

    case "left-bottom":
    case "left":
      drawX = marginX;
      drawY = canvasHeight - logoH - marginY;
      break;

    case "right-bottom":
    case "right":
      drawX = canvasWidth - logoW - marginX;
      drawY = canvasHeight - logoH - marginY;
      break;

    default:
      drawX = canvasWidth - logoW - marginX;
      drawY = canvasHeight - logoH - marginY;
      break;
  }

  return {
    x: Math.max(0, Math.min(drawX, canvasWidth - logoW)),
    y: Math.max(0, Math.min(drawY, canvasHeight - logoH)),
    width: logoW,
    height: logoH,
  };
}

/**
 * Renders the independent Biqolpo logo transparent layer with resolution-independent
 * proportional positioning, optional free-drag positioning, and customizable drop shadow.
 */
export function renderLogo({
  ctx,
  canvasWidth,
  canvasHeight,
  logo,
  placement,
  freePosition,
  scale,
  offsetXPercent,
  offsetYPercent,
  shadow,
}: RenderLogoParams): void {
  if (!logo || !logo.loaded || !logo.bitmap) {
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const bounds = calculateLogoBounds(
    canvasWidth,
    canvasHeight,
    logo,
    scale,
    placement,
    freePosition,
    offsetXPercent,
    offsetYPercent
  );

  // Apply resolution-independent shadow (custom or subtle default contrast shadow)
  applyCanvasShadow(ctx, canvasWidth, canvasHeight, shadow, {
    color: "rgba(0, 0, 0, 0.4)",
    blurRatio: 0.005,
    offsetYRatio: 0.002,
  });

  ctx.drawImage(logo.bitmap, bounds.x, bounds.y, bounds.width, bounds.height);

  resetCanvasShadow(ctx);
  ctx.restore();
}
