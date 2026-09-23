import type { CoverGeometry, EditorState, TransformState } from "../types/index.ts";
import { calculateCoverGeometry, screenDeltaToFrameDelta } from "../core/geometry.ts";
import { ZOOM_MAX, ZOOM_MIN } from "../config/frames.ts";

export interface CanvasInteractionOptions {
  canvas: HTMLCanvasElement;
  getState: () => EditorState;
  onTransformChange: (newTransform: TransformState) => void;
  onZoomChange?: (newZoom: number) => void;
}

export class CanvasInteraction {
  private canvas: HTMLCanvasElement;
  private getState: () => EditorState;
  private onTransformChange: (newTransform: TransformState) => void;
  private onZoomChange?: (newZoom: number) => void;

  private isDragging = false;
  private activePointerId: number | null = null;
  private lastClientX = 0;
  private lastClientY = 0;

  constructor(options: CanvasInteractionOptions) {
    this.canvas = options.canvas;
    this.getState = options.getState;
    this.onTransformChange = options.onTransformChange;
    this.onZoomChange = options.onZoomChange;

    this.bindEvents();
  }

  private bindEvents(): void {
    // Prevent default browser touch gestures on canvas
    this.canvas.style.touchAction = "none";

    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerUp);
    this.canvas.addEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
  }

  public destroy(): void {
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.removeEventListener("wheel", this.handleWheel);
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const state = this.getState();
    if (!state.sourceImage) return;

    // Only handle primary pointer (or single touch)
    if (this.isDragging) return;

    this.isDragging = true;
    this.activePointerId = e.pointerId;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if setPointerCapture fails
    }

    this.canvas.style.cursor = "grabbing";
    e.preventDefault();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDragging || e.pointerId !== this.activePointerId) return;

    const state = this.getState();
    const frame = state.frames.get(state.selectedFrameId);
    if (!state.sourceImage || !frame || !frame.loaded) return;

    const deltaX = e.clientX - this.lastClientX;
    const deltaY = e.clientY - this.lastClientY;

    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    const canvasRect = this.canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

    // Convert CSS pixel drag to frame-space movement
    const { deltaFrameX, deltaFrameY } = screenDeltaToFrameDelta(
      deltaX,
      deltaY,
      canvasRect.width,
      canvasRect.height,
      frame.width,
      frame.height
    );

    // Calculate updated clamped pan
    const proposedPanX = state.transform.panX + deltaFrameX;
    const proposedPanY = state.transform.panY + deltaFrameY;

    const geo: CoverGeometry = calculateCoverGeometry(
      frame.width,
      frame.height,
      state.sourceImage.width,
      state.sourceImage.height,
      {
        zoom: state.transform.zoom,
        panX: proposedPanX,
        panY: proposedPanY,
      }
    );

    this.onTransformChange({
      zoom: state.transform.zoom,
      panX: geo.clampedPanX,
      panY: geo.clampedPanY,
    });

    e.preventDefault();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.activePointerId) return;
    this.cleanupPointer();
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (e.pointerId !== this.activePointerId) return;
    this.cleanupPointer();
  };

  private cleanupPointer(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.activePointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(this.activePointerId)) {
          this.canvas.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // Ignored
      }
      this.activePointerId = null;
    }
    this.canvas.style.cursor = "grab";
  }

  private handleWheel = (e: WheelEvent): void => {
    const state = this.getState();
    const frame = state.frames.get(state.selectedFrameId);
    if (!state.sourceImage || !frame || !frame.loaded) return;

    e.preventDefault();

    // Smooth zoom delta
    const zoomDelta = -e.deltaY * 0.002;
    const newZoom = Math.min(Math.max(state.transform.zoom + zoomDelta, ZOOM_MIN), ZOOM_MAX);

    // Recompute and clamp pan with the new zoom
    const geo = calculateCoverGeometry(
      frame.width,
      frame.height,
      state.sourceImage.width,
      state.sourceImage.height,
      {
        zoom: newZoom,
        panX: state.transform.panX,
        panY: state.transform.panY,
      }
    );

    const newTransform: TransformState = {
      zoom: newZoom,
      panX: geo.clampedPanX,
      panY: geo.clampedPanY,
    };

    this.onTransformChange(newTransform);
    if (this.onZoomChange) {
      this.onZoomChange(newZoom);
    }
  };
}
