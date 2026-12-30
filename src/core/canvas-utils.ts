import type { LogoShadowConfig } from "../types/index.ts";

export interface DefaultShadowConfig {
  color: string;
  blurRatio: number;
  offsetYRatio: number;
}

/**
 * Converts a 3-digit / 6-digit hex or rgb(...) color string into an rgba(...) string
 * with opacity clamped to [0, 1].
 */
export function hexOrColorToRgba(color: string, opacity: number): string {
  const clampedOpacity = Math.max(0, Math.min(1, opacity));

  if (color.startsWith("#")) {
    const hex = color.slice(1).trim();
    let r = NaN;
    let g = NaN;
    let b = NaN;
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else if (hex.length >= 6) {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    }
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${clampedOpacity})`;
    }
  }

  if (color.startsWith("rgb")) {
    return color;
  }

  return `rgba(0, 0, 0, ${clampedOpacity})`;
}

/**
 * Applies a resolution-independent drop shadow scaled relative to min(canvasWidth, canvasHeight) / 1000
 * so preview and full-resolution export shadows remain proportionally identical.
 */
export function applyCanvasShadow(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  shadow?: LogoShadowConfig,
  defaultShadow?: DefaultShadowConfig
): void {
  const minDim = Math.max(1, Math.min(canvasWidth, canvasHeight));

  if (shadow && shadow.enabled) {
    const scale = minDim / 1000;
    const blur = shadow.blur > 0 ? Math.max(1, Math.round(shadow.blur * scale)) : 0;

    ctx.shadowColor = hexOrColorToRgba(shadow.color, shadow.opacity);
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = Math.round(shadow.offsetX * scale);
    ctx.shadowOffsetY = Math.round(shadow.offsetY * scale);
    return;
  }

  if (defaultShadow) {
    ctx.shadowColor = defaultShadow.color;
    ctx.shadowBlur =
      defaultShadow.blurRatio > 0
        ? Math.max(2, Math.round(minDim * defaultShadow.blurRatio))
        : 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY =
      defaultShadow.offsetYRatio !== 0
        ? Math.max(1, Math.round(minDim * defaultShadow.offsetYRatio))
        : 0;
  }
}

/**
 * Resets all canvas shadow properties so subsequent strokes, text, or images stay crisp.
 */
export function resetCanvasShadow(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
): void {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}
