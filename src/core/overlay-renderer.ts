import type { EditorState } from "../types/index.ts";

/**
 * Renders the selected overlay (Delivery Update frame, Customer Review frame, or Biqolpo Logo)
 * on top of the already-rendered photo layer.
 * Strictly guarantees that no color adjustments or filters are applied to the overlay.
 */
export function renderOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  state: EditorState,
  targetWidth: number,
  targetHeight: number
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (state.mode === "delivery-update" || state.mode === "customer-review") {
    const overlay = state.overlays.get(state.mode);
    if (overlay && overlay.loaded && overlay.bitmap) {
      // Draw frame across the full composition
      ctx.drawImage(overlay.bitmap, 0, 0, targetWidth, targetHeight);
    }
  } else if (state.mode === "logo-only") {
    const logoKey = state.logo.useWhite ? "biqolpo-white" : "biqolpo";
    const logoAsset = state.overlays.get(logoKey);

    if (logoAsset && logoAsset.loaded && logoAsset.bitmap) {
      const logoAspect = logoAsset.width / logoAsset.height;

      // Scale logo proportionally relative to canvas width
      const logoW = Math.max(20, targetWidth * state.logo.scale);
      const logoH = logoW / logoAspect;

      // Margins scaled proportionally to canvas size
      const marginX = (state.logo.offsetX / 100) * targetWidth * 0.15;
      const marginY = (state.logo.offsetY / 100) * targetHeight * 0.15;

      let drawX: number;
      if (state.logo.side === "left") {
        drawX = marginX;
      } else {
        drawX = targetWidth - logoW - marginX;
      }

      // Anchored to bottom
      const drawY = targetHeight - logoH - marginY;

      ctx.drawImage(logoAsset.bitmap, drawX, drawY, logoW, logoH);
    }
  }

  ctx.restore();
}
