import type {
  EditorState,
  LogoFreePosition,
  PhotoGeometry,
  SnapGuidesState,
  TransformState,
} from "../types/index.ts";
import { calculatePhotoGeometry, screenDeltaToOutputDelta } from "../core/geometry.ts";
import { calculateLogoBounds } from "../core/logo-renderer.ts";
import { calculateBadgeBounds } from "../core/dynamic-frame-renderer.ts";
import { ZOOM_MAX, ZOOM_MIN } from "../config/frame-styles.ts";

export interface CanvasInteractionOptions {
  canvas: HTMLCanvasElement;
  getState: () => EditorState;
  onTransformChange: (newTransform: TransformState, coalesceKey?: string) => void;
  onZoomChange?: (newZoom: number) => void;
  onLogoFreePositionChange?: (pos: LogoFreePosition, coalesceKey?: string) => void;
  onReviewFreePositionChange?: (pos: LogoFreePosition, coalesceKey?: string) => void;
  onCompareSplitChange?: (splitPercent: number) => void;
  onSnapGuidesChange?: (guides: SnapGuidesState) => void;
}

const SNAP_THRESHOLD_PERCENT = 1.5;

export class CanvasInteraction {
  private canvas: HTMLCanvasElement;
  private getState: () => EditorState;
  private onTransformChange: (newTransform: TransformState, coalesceKey?: string) => void;
  private onZoomChange?: (newZoom: number) => void;
  private onLogoFreePositionChange?: (pos: LogoFreePosition, coalesceKey?: string) => void;
  private onReviewFreePositionChange?: (pos: LogoFreePosition, coalesceKey?: string) => void;
  private onCompareSplitChange?: (splitPercent: number) => void;
  private onSnapGuidesChange?: (guides: SnapGuidesState) => void;

  private isDragging = false;
  private dragTarget: "photo" | "logo" | "split" | null = null;
  private draggedBadgeType: "logo" | "review" | null = null;
  private dragOffsetXPercent = 0;
  private dragOffsetYPercent = 0;
  private activePointerId: number | null = null;
  private lastClientX = 0;
  private lastClientY = 0;
  private abortController = new AbortController();

  constructor(options: CanvasInteractionOptions) {
    this.canvas = options.canvas;
    this.getState = options.getState;
    this.onTransformChange = options.onTransformChange;
    this.onZoomChange = options.onZoomChange;
    this.onLogoFreePositionChange = options.onLogoFreePositionChange;
    this.onReviewFreePositionChange = options.onReviewFreePositionChange;
    this.onCompareSplitChange = options.onCompareSplitChange;
    this.onSnapGuidesChange = options.onSnapGuidesChange;

    this.bindEvents();
  }

  private bindEvents(): void {
    const { signal } = this.abortController;
    this.canvas.style.touchAction = "none";

    this.canvas.addEventListener("pointerdown", this.handlePointerDown, { signal });
    this.canvas.addEventListener("pointermove", this.handlePointerMove, { signal });
    this.canvas.addEventListener("pointerup", this.handlePointerUp, { signal });
    this.canvas.addEventListener("pointercancel", this.handlePointerCancel, { signal });
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false, signal });
  }

  public destroy(): void {
    this.abortController.abort();
  }

  private isOverSplitDivider(clientX: number): boolean {
    const state = this.getState();
    if (state.compareMode !== "split" || !state.sourceImage) return false;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return false;
    const dividerX = rect.left + (state.compareSplit / 100) * rect.width;
    return Math.abs(clientX - dividerX) <= 14;
  }

  private getHitBadgeInfo(
    clientX: number,
    clientY: number
  ): { type: "logo" | "review"; centerXPercent: number; centerYPercent: number } | null {
    const state = this.getState();
    if (!state.sourceImage || state.compareMode === "hold-original") return null;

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
      const logoAsset =
        state.normalLogo.useCustomLogo && state.customLogo?.loaded
          ? state.customLogo
          : state.normalLogo.useWhite
            ? state.logos.white
            : state.logos.default;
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

      if (!hit) return null;
      return {
        type: "logo",
        centerXPercent: ((bounds.x + bounds.width / 2) / this.canvas.width) * 100,
        centerYPercent: ((bounds.y + bounds.height / 2) / this.canvas.height) * 100,
      };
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
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;

        if (b.rotation !== 0) {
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
          return {
            type: b.type,
            centerXPercent: (cx / this.canvas.width) * 100,
            centerYPercent: (cy / this.canvas.height) * 100,
          };
        }
      }
    }

    return null;
  }

  private getIdleCursor(hasBadgeHit: boolean, overSplit: boolean): string {
    if (overSplit) return "ew-resize";
    if (hasBadgeHit) return "move";
    const state = this.getState();
    return state.sourceImage && (state.transform.zoom > 1 || state.aspectRatio !== "original")
      ? "grab"
      : "default";
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const state = this.getState();
    if (!state.sourceImage || this.isDragging) return;

    if (this.isOverSplitDivider(e.clientX)) {
      this.dragTarget = "split";
      this.draggedBadgeType = null;
      this.canvas.style.cursor = "ew-resize";
    } else {
      const hitBadge = this.getHitBadgeInfo(e.clientX, e.clientY);
      this.dragTarget = hitBadge ? "logo" : "photo";
      this.draggedBadgeType = hitBadge?.type ?? null;

      if (hitBadge) {
        const canvasRect = this.canvas.getBoundingClientRect();
        if (canvasRect.width > 0 && canvasRect.height > 0) {
          const pointerXPercent = ((e.clientX - canvasRect.left) / canvasRect.width) * 100;
          const pointerYPercent = ((e.clientY - canvasRect.top) / canvasRect.height) * 100;
          this.dragOffsetXPercent = hitBadge.centerXPercent - pointerXPercent;
          this.dragOffsetYPercent = hitBadge.centerYPercent - pointerYPercent;
        } else {
          this.dragOffsetXPercent = 0;
          this.dragOffsetYPercent = 0;
        }
      } else {
        this.dragOffsetXPercent = 0;
        this.dragOffsetYPercent = 0;
      }

      this.canvas.style.cursor = "grabbing";
    }

    this.isDragging = true;
    this.activePointerId = e.pointerId;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {}

    e.preventDefault();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) {
      const overSplit = this.isOverSplitDivider(e.clientX);
      const hitBadge = overSplit ? null : this.getHitBadgeInfo(e.clientX, e.clientY);
      this.canvas.style.cursor = this.getIdleCursor(Boolean(hitBadge), overSplit);
      return;
    }

    if (e.pointerId !== this.activePointerId) return;

    const state = this.getState();
    if (!state.sourceImage) return;

    const canvasRect = this.canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

    // Case 0: Dragging Before/After Split Divider
    if (this.dragTarget === "split") {
      const splitPercent = Math.max(
        5,
        Math.min(95, ((e.clientX - canvasRect.left) / canvasRect.width) * 100)
      );
      this.onCompareSplitChange?.(Math.round(splitPercent * 10) / 10);
      e.preventDefault();
      return;
    }

    // Case 1: Dragging Logo / Badge with magnetic center snap guides
    if (this.dragTarget === "logo") {
      const pointerXPercent = ((e.clientX - canvasRect.left) / canvasRect.width) * 100;
      const pointerYPercent = ((e.clientY - canvasRect.top) / canvasRect.height) * 100;
      let normX = Math.max(0, Math.min(100, pointerXPercent + this.dragOffsetXPercent));
      let normY = Math.max(0, Math.min(100, pointerYPercent + this.dragOffsetYPercent));

      const verticalCenter = Math.abs(normX - 50) <= SNAP_THRESHOLD_PERCENT;
      const horizontalCenter = Math.abs(normY - 50) <= SNAP_THRESHOLD_PERCENT;
      if (verticalCenter) normX = 50;
      if (horizontalCenter) normY = 50;

      this.onSnapGuidesChange?.({ verticalCenter, horizontalCenter });

      const pos: LogoFreePosition = {
        xPercent: Math.round(normX * 10) / 10,
        yPercent: Math.round(normY * 10) / 10,
      };

      if (state.mode === "logo-only") {
        this.onLogoFreePositionChange?.(pos, "nl-drag");
      } else if (state.mode === "photocard") {
        if (this.draggedBadgeType === "review") {
          this.onReviewFreePositionChange?.(pos, "pc-review-drag");
        } else {
          this.onLogoFreePositionChange?.(pos, "pc-logo-drag");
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

    const currentGeo = calculatePhotoGeometry(
      state.sourceImage.width,
      state.sourceImage.height,
      state.transform,
      state.aspectRatio,
      state.fillMode
    );

    const { deltaOutputX, deltaOutputY } = screenDeltaToOutputDelta(
      deltaX,
      deltaY,
      canvasRect.width,
      canvasRect.height,
      currentGeo.outputWidth,
      currentGeo.outputHeight
    );

    const geo: PhotoGeometry = calculatePhotoGeometry(
      state.sourceImage.width,
      state.sourceImage.height,
      {
        zoom: state.transform.zoom,
        panX: state.transform.panX + deltaOutputX,
        panY: state.transform.panY + deltaOutputY,
      },
      state.aspectRatio,
      state.fillMode
    );

    this.onTransformChange(
      {
        zoom: state.transform.zoom,
        panX: geo.clampedPanX,
        panY: geo.clampedPanY,
      },
      "pan"
    );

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
    const wasLogoDrag = this.dragTarget === "logo";
    this.isDragging = false;
    this.dragTarget = null;
    this.draggedBadgeType = null;
    this.dragOffsetXPercent = 0;
    this.dragOffsetYPercent = 0;

    if (wasLogoDrag) {
      this.onSnapGuidesChange?.({ verticalCenter: false, horizontalCenter: false });
    }

    if (this.activePointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(this.activePointerId)) {
          this.canvas.releasePointerCapture(this.activePointerId);
        }
      } catch {}
      this.activePointerId = null;
    }
    this.canvas.style.cursor = this.getIdleCursor(false, false);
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
      },
      state.aspectRatio,
      state.fillMode
    );

    this.onTransformChange(
      {
        zoom: newZoom,
        panX: geo.clampedPanX,
        panY: geo.clampedPanY,
      },
      "zoom"
    );
    this.onZoomChange?.(newZoom);
  };
}
