import type { EditorState } from "../types/index.ts";
import { renderBrandingLayer } from "./renderer.ts";

/**
 * Backwards-compatible bridge delegating to the new dynamic branding renderer.
 */
export function renderOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  state: EditorState,
  targetWidth: number,
  targetHeight: number
): void {
  renderBrandingLayer(ctx, state, targetWidth, targetHeight);
}
