import type {
  BadgePosition,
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
  onBadgePositionChange?: (pos: BadgePosition) => void;
}

export class CanvasInteraction {
  private canvas: HTMLCanvasElement;
  private getState: () => EditorState;
  private onTransformChange: (newTransform: TransformState) => void;
  private onZoomChange?: (newZoom: number) => void;
  private onLogoFreePositionChange?: (pos: LogoFreePosition) => void;
  private onBadgePositionChange?: (pos: BadgePosition) => void;

  private isDragging = false;
  private dragTarget: "photo" | "logo" | null = null;
  private activePointerId: number | null = null;
  private lastClientX = 0;
  private lastClientY = 0;

  constructor(options: CanvasInteractionOptions) {
    this.canvas = options.canvas;
    this.getState = options.getState;
    this.onTransformChange = options.onTransformChange;
    this.onZoomChange = options.onZoomChange;
    this.onLogoFreePositionChange = options.onLogoFreePositionChange;
    this.onBadgePositionChange = options.onBadgePositionChange;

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
   * Tests if the pointer coordinates are inside the logo or badge box.
   */
  private hitTestLogoOrBadge(clientX: number, clientY: number): boolean {
    const state = this.getState();
    const canvasRect = this.canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return false;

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

      return (
        backingX >= bounds.x - hitPad &&
        backingX <= bounds.x + bounds.width + hitPad &&
        backingY >= bounds.y - hitPad &&
        backingY <= bounds.y + bounds.height + hitPad
      );
    }

    if (state.mode === "photocard") {
      const style = state.photocard.frameStyle;
      if (style.startsWith("delivery-") || style === "delivery-update" || style === "customer-review") {
        const badges = calculateBadgeBounds(
          this.canvas.width,
          this.canvas.height,
          state.photocard.badgePosition,
          style,
          state.photocard.customerReviewSwap,
          state.photocard.frameMargin,
          state.photocard.logoScale
        );

        return badges.some(
          (b) =>
            backingX >= b.x - hitPad &&
            backingX <= b.x + b.width + hitPad &&
            backingY >= b.y - hitPad &&
            backingY <= b.y + b.height + hitPad
        );
      }

      // Minimal frames or none
      const logoAsset = state.photocard.useWhiteLogo ? state.logos.white : state.logos.default;
      const bounds = calculateLogoBounds(
        this.canvas.width,
        this.canvas.height,
        logoAsset,
        state.photocard.logoScale,
        state.photocard.logoPlacement,
        null,
        state.photocard.logoOffsetX,
        state.photocard.logoOffsetY
      );

      return (
        backingX >= bounds.x - hitPad &&
        backingX <= bounds.x + bounds.width + hitPad &&
        backingY >= bounds.y - hitPad &&
        backingY <= bounds.y + bounds.height + hitPad
      );
    }

    return false;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const state = this.getState();
    if (!state.sourceImage) return;

    if (this.isDragging) return;

    // Determine drag target: logo/badge or photo
    const isOverLogo = this.hitTestLogoOrBadge(e.clientX, e.clientY);
    this.dragTarget = isOverLogo ? "logo" : "photo";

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
      const isOverLogo = this.hitTestLogoOrBadge(e.clientX, e.clientY);
      this.canvas.style.cursor = isOverLogo ? "move" : "grab";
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

      if (state.mode === "logo-only") {
        this.onLogoFreePositionChange?.({
          xPercent: Math.round(normX * 10) / 10,
          yPercent: Math.round(normY * 10) / 10,
        });
      } else if (state.mode === "photocard") {
        // Find nearest perimeter badge position: top, bottom, left, right or corners
        const nearestPos = this.calculateNearestBadgePosition(normX / 100, normY / 100);
        this.onBadgePositionChange?.(nearestPos);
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

  /**
   * Snaps normalized pointer position (0..1) to nearest frame perimeter placement.
   */
  private calculateNearestBadgePosition(nx: number, ny: number): BadgePosition {
    // Distances to middle edges
    const distTop = ny;
    const distBottom = 1 - ny;
    const distLeft = nx;
    const distRight = 1 - nx;

    // Check corners
    if (nx < 0.25 && ny < 0.25) return "left-top";
    if (nx > 0.75 && ny < 0.25) return "right-top";
    if (nx < 0.25 && ny > 0.75) return "left-bottom";
    if (nx > 0.75 && ny > 0.75) return "right-bottom";

    // Middle perimeter positions
    const minDist = Math.min(distTop, distBottom, distLeft, distRight);
    if (minDist === distTop) return "top-middle";
    if (minDist === distBottom) return "bottom-middle";
    if (minDist === distLeft) return "left-middle";
    return "right-middle";
  }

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
