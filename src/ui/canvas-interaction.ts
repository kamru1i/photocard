import type {
  EditorState,
  LogoFreePosition,
  PhotoGeometry,
  TransformState,
} from "../types/index.ts";
import { calculatePhotoGeometry, screenDeltaToOutputDelta } from "../core/geometry.ts";
import { calculateLogoBounds } from "../core/logo-renderer.ts";
import { calculateBadgeBounds } from "../core/dynamic-frame-renderer.ts";
import { ZOOM_MAX, ZOOM_MIN } from "../config/assets.ts";

export interface CanvasInteractionOptions {
  canvas: HTMLCanvasElement;
  getState: () => EditorState;
  onTransformChange: (newTransform: TransformState) => void;
  onZoomChange?: (newZoom: number) => void;
  onLogoFreePositionChange?: (pos: LogoFreePosition) => void;
  onReviewFreePositionChange?: (pos: LogoFreePosition) => void;
}

export class CanvasInteraction {
  private canvas: HTMLCanvasElement;
  private getState: () => EditorState;
  private onTransformChange: (newTransform: TransformState) => void;
  private onZoomChange?: (newZoom: number) => void;
  private onLogoFreePositionChange?: (pos: LogoFreePosition) => void;
  private onReviewFreePositionChange?: (pos: LogoFreePosition) => void;

  private isDragging = false;
  private dragTarget: "photo" | "logo" | null = null;
  private draggedBadgeType: "logo" | "review" | null = null;
  private activePointerId: number | null = null;
  private lastClientX = 0;
  private lastClientY = 0;

  constructor(options: CanvasInteractionOptions) {
    this.canvas = options.canvas;
    this.getState = options.getState;
    this.onTransformChange = options.onTransformChange;
    this.onZoomChange = options.onZoomChange;
    this.onLogoFreePositionChange = options.onLogoFreePositionChange;
    this.onReviewFreePositionChange = options.onReviewFreePositionChange;

    this.bindEvents();
  }

  private bindEvents(): void {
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

  /**
   * Identifies if pointer coordinates are over a logo or review badge box.
   */
  private getHitBadgeType(clientX: number, clientY: number): "logo" | "review" | null {
    const state = this.getState();
    if (!state.sourceImage) return null;

    const canvasRect = this.canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return null;

    const cssX = clientX - canvasRect.left;
    const cssY = clientY - canvasRect.top;

    const scaleX = this.canvas.width / canvasRect.width;
    const scaleY = this.canvas.height / canvasRect.height;
    const backingX = cssX * scaleX;
    const backingY = cssY * scaleY;

    const hitPad = 14 * scaleX;

    if (state.mode === "logo-only") {
      const logoAsset = state.normalLogo.useWhite ? state.logos.white : state.logos.default;
      const bounds = calculateLogoBounds(
        this.canvas.width,
        this.canvas.height,
        logoAsset,
        state.normalLogo.logoScale,
        state.normalLogo.placement,
        state.normalLogo.freePosition,
        state.normalLogo.offsetX,
        state.normalLogo.offsetY
      );

      const hit =
        backingX >= bounds.x - hitPad &&
        backingX <= bounds.x + bounds.width + hitPad &&
        backingY >= bounds.y - hitPad &&
        backingY <= bounds.y + bounds.height + hitPad;

      return hit ? "logo" : null;
    }

    if (state.mode === "photocard") {
      const style = state.photocard.frameStyle;
      if (style === "none") return null;

      const badges = calculateBadgeBounds(
        this.canvas.width,
        this.canvas.height,
        state.photocard.badgePosition,
        style,
        state.photocard.customerReviewSwap,
        state.photocard.frameMargin,
        state.photocard.logoScale,
        state.photocard.logoFreePos,
        state.photocard.reviewFreePos,
        state.photocard.logoRotation,
        state.photocard.reviewRotation
      );

      for (const b of badges) {
        let localX = backingX;
        let localY = backingY;

        if (b.rotation !== 0) {
          const cx = b.x + b.width / 2;
          const cy = b.y + b.height / 2;
          const rad = (-b.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const dx = backingX - cx;
          const dy = backingY - cy;
          localX = cx + dx * cos - dy * sin;
          localY = cy + dx * sin + dy * cos;
        }

        if (
          localX >= b.x - hitPad &&
          localX <= b.x + b.width + hitPad &&
          localY >= b.y - hitPad &&
          localY <= b.y + b.height + hitPad
        ) {
          return b.type;
        }
      }
    }

    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    // Ignore non-primary mouse buttons (e.g., right-click for context menu)
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const state = this.getState();
    if (!state.sourceImage) return;

    if (this.isDragging) return;

    // Determine drag target: logo/badge or photo
    const hitBadge = this.getHitBadgeType(e.clientX, e.clientY);
    this.dragTarget = hitBadge ? "logo" : "photo";
    this.draggedBadgeType = hitBadge;

    this.isDragging = true;
    this.activePointerId = e.pointerId;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {}

    this.canvas.style.cursor = "grabbing";
    e.preventDefault();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    // When hovering (not dragging), update cursor style if over logo
    if (!this.isDragging) {
      const hitBadge = this.getHitBadgeType(e.clientX, e.clientY);
      this.canvas.style.cursor = hitBadge ? "move" : "grab";
      return;
    }

    if (e.pointerId !== this.activePointerId) return;

    const state = this.getState();
    if (!state.sourceImage) return;

    const canvasRect = this.canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

    // Case 1: Dragging Logo / Badge
    if (this.dragTarget === "logo") {
      const normX = Math.max(0, Math.min(100, ((e.clientX - canvasRect.left) / canvasRect.width) * 100));
      const normY = Math.max(0, Math.min(100, ((e.clientY - canvasRect.top) / canvasRect.height) * 100));
      const pos: LogoFreePosition = {
        xPercent: Math.round(normX * 10) / 10,
        yPercent: Math.round(normY * 10) / 10,
      };

      if (state.mode === "logo-only") {
        this.onLogoFreePositionChange?.(pos);
      } else if (state.mode === "photocard") {
        if (this.draggedBadgeType === "review") {
          this.onReviewFreePositionChange?.(pos);
        } else {
          this.onLogoFreePositionChange?.(pos);
        }
      }
      e.preventDefault();
      return;
    }

    // Case 2: Panning Photo
    const deltaX = e.clientX - this.lastClientX;
    const deltaY = e.clientY - this.lastClientY;

    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    // Convert CSS pixel drag to output photo coordinates
    const { deltaOutputX, deltaOutputY } = screenDeltaToOutputDelta(
      deltaX,
      deltaY,
      canvasRect.width,
      canvasRect.height,
      state.sourceImage.width,
      state.sourceImage.height
    );

    const proposedPanX = state.transform.panX + deltaOutputX;
    const proposedPanY = state.transform.panY + deltaOutputY;

    const geo: PhotoGeometry = calculatePhotoGeometry(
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
    this.dragTarget = null;
    this.draggedBadgeType = null;
    if (this.activePointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(this.activePointerId)) {
          this.canvas.releasePointerCapture(this.activePointerId);
        }
      } catch {}
      this.activePointerId = null;
    }
    this.canvas.style.cursor = "grab";
  }

  private handleWheel = (e: WheelEvent): void => {
    const state = this.getState();
    if (!state.sourceImage) return;

    e.preventDefault();

    const zoomDelta = -e.deltaY * 0.002;
    const newZoom = Math.min(Math.max(state.transform.zoom + zoomDelta, ZOOM_MIN), ZOOM_MAX);

    const geo = calculatePhotoGeometry(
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
