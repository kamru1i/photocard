import type { LogoAsset, LogoPlacement, LogoSide } from "../types/index.ts";

export interface RenderLogoParams {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  canvasWidth: number;
  canvasHeight: number;
  logo: LogoAsset;
  placement: LogoPlacement | LogoSide;
  scale: number; // proportional to canvas width (e.g. 0.15 to 0.50)
  offsetXPercent: number; // percentage of min(canvasWidth, canvasHeight)
  offsetYPercent: number; // percentage of min(canvasWidth, canvasHeight)
}

/**
 * Renders the independent Biqolpo logo transparent layer with resolution-independent
 * proportional positioning and dimensions across any canvas aspect ratio.
 */
export function renderLogo({
  ctx,
  canvasWidth,
  canvasHeight,
  logo,
  placement,
  scale,
  offsetXPercent,
  offsetYPercent,
}: RenderLogoParams): void {
  if (!logo || !logo.loaded || !logo.bitmap) {
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Intrinsic logo aspect ratio (Biqolpo logo is 5948 x 1720, aspect ~ 3.458)
  const intrinsicW = logo.width || (logo.bitmap as ImageBitmap).width || 5948;
  const intrinsicH = logo.height || (logo.bitmap as ImageBitmap).height || 1720;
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

  // Symmetric margins proportional to minDim
  const marginX = Math.round((offsetXPercent / 100) * minDim);
  const marginY = Math.round((offsetYPercent / 100) * minDim);

  let drawX: number;
  let drawY: number;

  switch (placement) {
    case "left-top":
      drawX = marginX;
      drawY = marginY;
      break;

    case "right-top":
      drawX = canvasWidth - logoW - marginX;
      drawY = marginY;
      break;

    case "center-top":
      drawX = Math.round((canvasWidth - logoW) / 2);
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

    case "center-bottom":
      drawX = Math.round((canvasWidth - logoW) / 2);
      drawY = canvasHeight - logoH - marginY;
      break;

    default:
      drawX = marginX;
      drawY = canvasHeight - logoH - marginY;
      break;
  }

  // Subtle drop shadow for high contrast on light or busy photo backgrounds
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = Math.max(2, Math.round(minDim * 0.005));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, Math.round(minDim * 0.002));

  ctx.drawImage(logo.bitmap, drawX, drawY, logoW, logoH);

  ctx.restore();
}
