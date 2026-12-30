import type {
  BadgePosition,
  FrameStyleId,
  LogoAsset,
  LogoFreePosition,
  LogoShadowConfig,
} from "../types/index.ts";
import { BIQOLPO_GREEN } from "../config/frame-styles.ts";
import { applyCanvasShadow, resetCanvasShadow } from "./canvas-utils.ts";

export interface DynamicFrameOptions {
  badgePosition?: BadgePosition;
  customerReviewSwap?: boolean;
  logoAsset?: LogoAsset | null;
  useWhiteLogo?: boolean;
  customAccentColor?: string | null;
  reviewBadgeText?: string;
  marginPercent?: number; // e.g. 3.5 (means 3.5% of min(width, height))
  strokeMultiplier?: number; // e.g. 1.0
  badgeScale?: number; // e.g. 0.28
  shadow?: LogoShadowConfig;
  logoFreePos?: LogoFreePosition | null;
  reviewFreePos?: LogoFreePosition | null;
  logoRotation?: number; // degrees
  reviewRotation?: number; // degrees
}

export interface BadgeBoxBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  type: "logo" | "review";
  rotation: number;
}

/**
 * Calculates the exact bounds of badge box(es) on the canvas for rendering and hit testing.
 */
export function calculateBadgeBounds(
  width: number,
  height: number,
  position: BadgePosition = "top-middle",
  style: FrameStyleId = "delivery-update",
  swap = false,
  marginPercent = 3.5,
  badgeScale = 0.28,
  logoFreePos?: LogoFreePosition | null,
  reviewFreePos?: LogoFreePosition | null,
  logoRotation = 0,
  reviewRotation = 0
): BadgeBoxBounds[] {
  if (style === "none") return [];

  const minDim = Math.min(width, height);
  const baseMargin = Math.max(4, Math.round(minDim * (marginPercent / 100)));

  // Proportional badge dimensions (safely clamped for tiny canvases)
  const isReview = style.startsWith("customer-review");
  const scaleFactor = isReview ? 1.32 : 1.16;
  const badgeW = Math.min(
    Math.max(120, Math.round(minDim * badgeScale * scaleFactor)),
    Math.max(40, width - 4)
  );
  const badgeH = Math.min(
    Math.max(34, Math.round(badgeW * (isReview ? 0.22 : 0.26))),
    Math.max(20, height - 4)
  );

  function getCoordsForPos(pos: BadgePosition, rot = 0): { x: number; y: number } {
    const maxX = Math.max(2, width - badgeW - 2);
    const maxY = Math.max(2, height - badgeH - 2);
    const isVerticalRot = Math.abs(Math.sin((rot * Math.PI) / 180)) > 0.7;

    switch (pos) {
      case "top-middle":
      case "center-top":
        return {
          x: Math.round((width - badgeW) / 2),
          y: Math.max(2, Math.min(maxY, baseMargin - Math.round(badgeH * 0.45))),
        };

      case "bottom-middle":
      case "center-bottom":
        return {
          x: Math.round((width - badgeW) / 2),
          y: Math.max(2, Math.min(maxY, height - baseMargin - Math.round(badgeH * 0.55))),
        };

      case "left-middle":
        if (isVerticalRot) {
          const cx = Math.max(Math.round(badgeH / 2) + 2, baseMargin);
          return {
            x: Math.round(cx - badgeW / 2),
            y: Math.round((height - badgeH) / 2),
          };
        }
        return {
          x: Math.max(2, Math.min(maxX, baseMargin + Math.round(minDim * 0.015))),
          y: Math.round((height - badgeH) / 2),
        };

      case "right-middle":
        if (isVerticalRot) {
          const cx = Math.min(width - Math.round(badgeH / 2) - 2, width - baseMargin);
          return {
            x: Math.round(cx - badgeW / 2),
            y: Math.round((height - badgeH) / 2),
          };
        }
        return {
          x: Math.max(2, Math.min(maxX, width - badgeW - baseMargin - Math.round(minDim * 0.015))),
          y: Math.round((height - badgeH) / 2),
        };

      case "left-top":
        return {
          x: Math.max(2, Math.min(maxX, baseMargin + Math.round(minDim * 0.015))),
          y: Math.max(2, Math.min(maxY, baseMargin + Math.round(minDim * 0.015))),
        };

      case "right-top":
        return {
          x: Math.max(2, Math.min(maxX, width - badgeW - baseMargin - Math.round(minDim * 0.015))),
          y: Math.max(2, Math.min(maxY, baseMargin + Math.round(minDim * 0.015))),
        };

      case "left-bottom":
        return {
          x: Math.max(2, Math.min(maxX, baseMargin + Math.round(minDim * 0.015))),
          y: Math.max(2, Math.min(maxY, height - badgeH - baseMargin - Math.round(minDim * 0.015))),
        };

      case "right-bottom":
        return {
          x: Math.max(2, Math.min(maxX, width - badgeW - baseMargin - Math.round(minDim * 0.015))),
          y: Math.max(2, Math.min(maxY, height - badgeH - baseMargin - Math.round(minDim * 0.015))),
        };

      default:
        return {
          x: Math.round((width - badgeW) / 2),
          y: Math.max(2, Math.min(maxY, baseMargin - Math.round(badgeH * 0.28))),
        };
    }
  }

  function getOppositePos(pos: BadgePosition): BadgePosition {
    switch (pos) {
      case "top-middle":
      case "center-top":
        return "bottom-middle";
      case "bottom-middle":
      case "center-bottom":
        return "top-middle";
      case "left-middle":
        return "right-middle";
      case "right-middle":
        return "left-middle";
      case "left-top":
        return "right-bottom";
      case "right-top":
        return "left-bottom";
      case "left-bottom":
        return "right-top";
      case "right-bottom":
        return "left-top";
      default:
        return "bottom-middle";
    }
  }

  function getFreeCoords(pos: LogoFreePosition, rot = 0): { x: number; y: number } {
    const rad = (rot * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const halfExtentX = (badgeW * cos + badgeH * sin) / 2;
    const halfExtentY = (badgeW * sin + badgeH * cos) / 2;

    const targetCx = width * (pos.xPercent / 100);
    const targetCy = height * (pos.yPercent / 100);

    const clampedCx = Math.max(2 + halfExtentX, Math.min(width - 2 - halfExtentX, targetCx));
    const clampedCy = Math.max(2 + halfExtentY, Math.min(height - 2 - halfExtentY, targetCy));

    return {
      x: Math.round(clampedCx - badgeW / 2),
      y: Math.round(clampedCy - badgeH / 2),
    };
  }

  if (isReview) {
    const posA = position;
    const posB = getOppositePos(position);

    const logoPos = swap ? posB : posA;
    const reviewPos = swap ? posA : posB;

    const defaultLogoCoords = getCoordsForPos(logoPos, logoRotation);
    const defaultReviewCoords = getCoordsForPos(reviewPos, reviewRotation);

    const logoCoords = logoFreePos ? getFreeCoords(logoFreePos, logoRotation) : defaultLogoCoords;
    const reviewCoords = reviewFreePos ? getFreeCoords(reviewFreePos, reviewRotation) : defaultReviewCoords;

    return [
      { x: logoCoords.x, y: logoCoords.y, width: badgeW, height: badgeH, type: "logo", rotation: logoRotation },
      { x: reviewCoords.x, y: reviewCoords.y, width: badgeW, height: badgeH, type: "review", rotation: reviewRotation },
    ];
  }

  // Single badge frames (Delivery Update family & minimal frames)
  const defaultCoords = getCoordsForPos(position, logoRotation);
  const logoCoords = logoFreePos ? getFreeCoords(logoFreePos, logoRotation) : defaultCoords;

  return [{ x: logoCoords.x, y: logoCoords.y, width: badgeW, height: badgeH, type: "logo", rotation: logoRotation }];
}

/**
 * Renders a resolution-independent, mathematically scalable dynamic decorative frame
 * directly onto a 2D canvas context.
 */
export function renderDynamicFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId,
  options: DynamicFrameOptions = {}
): void {
  if (style === "none") {
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const minDim = Math.min(width, height);
  const marginPercent = options.marginPercent ?? 3.5;
  const strokeMultiplier = options.strokeMultiplier ?? 1.0;
  const baseMargin = Math.max(4, Math.round(minDim * (marginPercent / 100)));
  const strokeThick = Math.max(2, Math.round(minDim * 0.006 * strokeMultiplier));
  const strokeThin = Math.max(1, Math.round(minDim * 0.0025 * strokeMultiplier));

  const customAccent = options.customAccentColor?.trim() || null;
  const accent = (fallback: string) => customAccent || fallback;

  switch (style) {
    case "delivery-update":
      renderDeliveryFrame(ctx, width, height, style, accent(BIQOLPO_GREEN), options, baseMargin, strokeThick, minDim);
      break;

    case "delivery-emerald":
      renderDeliveryFrame(ctx, width, height, style, accent("#059669"), options, baseMargin, strokeThick, minDim);
      break;

    case "delivery-white":
      renderDeliveryFrame(ctx, width, height, style, accent("#FFFFFF"), options, baseMargin, strokeThick, minDim);
      break;

    case "delivery-midnight":
      renderDeliveryFrame(ctx, width, height, style, accent("#1E293B"), options, baseMargin, strokeThick, minDim);
      break;

    case "delivery-double":
      renderDeliveryDoubleFrame(ctx, width, height, style, accent(BIQOLPO_GREEN), options, baseMargin, strokeThick, strokeThin, minDim);
      break;

    case "customer-review":
      renderCustomerReviewFrame(ctx, width, height, style, accent(BIQOLPO_GREEN), options, baseMargin, strokeThick, minDim);
      break;

    case "customer-review-emerald":
      renderCustomerReviewFrame(ctx, width, height, style, accent("#059669"), options, baseMargin, strokeThick, minDim);
      break;

    case "customer-review-white":
      renderCustomerReviewFrame(ctx, width, height, style, accent("#FFFFFF"), options, baseMargin, strokeThick, minDim);
      break;

    case "customer-review-midnight":
      renderCustomerReviewFrame(ctx, width, height, style, accent("#1E293B"), options, baseMargin, strokeThick, minDim);
      break;

    case "customer-review-double":
      renderCustomerReviewDoubleFrame(ctx, width, height, style, accent(BIQOLPO_GREEN), options, baseMargin, strokeThick, strokeThin, minDim);
      break;

    case "clean":
      renderCleanBorder(ctx, width, height, baseMargin, strokeThick, minDim, customAccent);
      renderMinimalFrameBadgeBox(ctx, width, height, "clean", options, strokeThick, accent("#FFFFFF"));
      break;

    case "double":
      renderDoubleBorder(ctx, width, height, baseMargin, strokeThick, strokeThin, minDim, customAccent);
      renderMinimalFrameBadgeBox(ctx, width, height, "double", options, strokeThick, accent("#FFFFFF"));
      break;

    case "corner-accent":
      renderCornerAccent(ctx, width, height, baseMargin, strokeThick, minDim, customAccent);
      renderMinimalFrameBadgeBox(ctx, width, height, "corner-accent", options, strokeThick, accent(BIQOLPO_GREEN));
      break;

    case "premium":
      renderPremiumFrame(ctx, width, height, baseMargin, strokeThick, strokeThin, minDim, customAccent);
      renderMinimalFrameBadgeBox(ctx, width, height, "premium", options, strokeThick, accent("#F59E0B"));
      break;

    case "offset":
      renderMinimalOffset(ctx, width, height, baseMargin, strokeThick, strokeThin, minDim, customAccent);
      renderMinimalFrameBadgeBox(ctx, width, height, "offset", options, strokeThick, accent("#06B6D4"));
      break;
  }

  ctx.restore();
}

/**
 * Helper to draw a rounded rectangle path compatible across all browsers.
 */
function drawRoundRectPath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

/**
 * Official Delivery Update Frame:
 * Smooth perimeter border with an integrated white capsule badge box containing the Biqolpo logo.
 */
function renderDeliveryFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId,
  color: string,
  options: DynamicFrameOptions,
  margin: number,
  stroke: number,
  minDim: number
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const cornerRadius = Math.round(minDim * 0.024);

  // Subtle outer shadow on frame line
  ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.005));

  // 1. Draw outer rounded perimeter line
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  drawRoundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.stroke();

  // Reset shadow for crisp badge box
  resetCanvasShadow(ctx);

  // 2. Render integrated badge box
  const badgePosition = options.badgePosition || "top-middle";
  const badges = calculateBadgeBounds(
    width,
    height,
    badgePosition,
    style,
    false,
    options.marginPercent,
    options.badgeScale,
    options.logoFreePos,
    options.reviewFreePos,
    options.logoRotation,
    options.reviewRotation
  );

  if (badges.length > 0) {
    const b = badges[0];
    renderLogoBadgeBox(
      ctx,
      width,
      height,
      b.x,
      b.y,
      b.width,
      b.height,
      color,
      stroke,
      options.logoAsset,
      options.useWhiteLogo,
      b.rotation,
      options.shadow
    );
  }
}

/**
 * Official Customer Review Frame:
 * Smooth perimeter border with TWO integrated white capsule badge boxes (Logo + Vector Customer Review).
 */
function renderCustomerReviewFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId,
  color: string,
  options: DynamicFrameOptions,
  margin: number,
  stroke: number,
  minDim: number
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const cornerRadius = Math.round(minDim * 0.024);

  // Outer shadow on frame line
  ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.005));

  // 1. Draw outer rounded perimeter line
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  drawRoundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.stroke();

  // Reset shadow
  resetCanvasShadow(ctx);

  // 2. Render both integrated badge boxes
  const badgePosition = options.badgePosition || "top-middle";
  const badges = calculateBadgeBounds(
    width,
    height,
    badgePosition,
    style,
    options.customerReviewSwap,
    options.marginPercent,
    options.badgeScale,
    options.logoFreePos,
    options.reviewFreePos,
    options.logoRotation,
    options.reviewRotation
  );

  badges.forEach((b) => {
    if (b.type === "logo") {
      renderLogoBadgeBox(
        ctx,
        width,
        height,
        b.x,
        b.y,
        b.width,
        b.height,
        color,
        stroke,
        options.logoAsset,
        options.useWhiteLogo,
        b.rotation,
        options.shadow
      );
    } else if (b.type === "review") {
      renderCustomerReviewBadgeBox(
        ctx,
        width,
        height,
        b.x,
        b.y,
        b.width,
        b.height,
        color,
        stroke,
        b.rotation,
        options.shadow,
        options.reviewBadgeText
      );
    }
  });
}

/**
 * Delivery Update Double Line Frame:
 * Double perimeter border in brand green with badge box.
 */
function renderDeliveryDoubleFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId,
  color: string,
  options: DynamicFrameOptions,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number
): void {
  const gap = Math.round(minDim * 0.012);
  const cornerRadius = Math.round(minDim * 0.024);

  // Outer Line
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeThick;
  drawRoundRectPath(ctx, margin, margin, width - margin * 2, height - margin * 2, cornerRadius);
  ctx.stroke();

  // Inner Line
  const im = margin + gap;
  ctx.lineWidth = strokeThin;
  ctx.strokeStyle = color;
  drawRoundRectPath(ctx, im, im, width - im * 2, height - im * 2, Math.max(2, cornerRadius - gap));
  ctx.stroke();

  // Badge box
  const badgePosition = options.badgePosition || "top-middle";
  const badges = calculateBadgeBounds(
    width,
    height,
    badgePosition,
    style,
    false,
    options.marginPercent,
    options.badgeScale,
    options.logoFreePos,
    options.reviewFreePos,
    options.logoRotation,
    options.reviewRotation
  );
  if (badges.length > 0) {
    const b = badges[0];
    renderLogoBadgeBox(
      ctx,
      width,
      height,
      b.x,
      b.y,
      b.width,
      b.height,
      color,
      strokeThick,
      options.logoAsset,
      options.useWhiteLogo,
      b.rotation,
      options.shadow
    );
  }
}

/**
 * Customer Review Double Line Frame:
 * Double perimeter border in brand green with dual badge boxes (Logo + Customer Review).
 */
function renderCustomerReviewDoubleFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId,
  color: string,
  options: DynamicFrameOptions,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number
): void {
  const gap = Math.round(minDim * 0.012);
  const cornerRadius = Math.round(minDim * 0.024);

  // Outer Line
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeThick;
  drawRoundRectPath(ctx, margin, margin, width - margin * 2, height - margin * 2, cornerRadius);
  ctx.stroke();

  // Inner Line
  const im = margin + gap;
  ctx.lineWidth = strokeThin;
  ctx.strokeStyle = color;
  drawRoundRectPath(ctx, im, im, width - im * 2, height - im * 2, Math.max(2, cornerRadius - gap));
  ctx.stroke();

  // Render both integrated badge boxes
  const badgePosition = options.badgePosition || "top-middle";
  const badges = calculateBadgeBounds(
    width,
    height,
    badgePosition,
    style,
    options.customerReviewSwap,
    options.marginPercent,
    options.badgeScale,
    options.logoFreePos,
    options.reviewFreePos,
    options.logoRotation,
    options.reviewRotation
  );

  badges.forEach((b) => {
    if (b.type === "logo") {
      renderLogoBadgeBox(
        ctx,
        width,
        height,
        b.x,
        b.y,
        b.width,
        b.height,
        color,
        strokeThick,
        options.logoAsset,
        options.useWhiteLogo,
        b.rotation,
        options.shadow
      );
    } else if (b.type === "review") {
      renderCustomerReviewBadgeBox(
        ctx,
        width,
        height,
        b.x,
        b.y,
        b.width,
        b.height,
        color,
        strokeThick,
        b.rotation,
        options.shadow,
        options.reviewBadgeText
      );
    }
  });
}

/**
 * Renders the logo capsule badge box on minimal frames (Clean, Double, Corner Accent, Premium, Offset).
 */
function renderMinimalFrameBadgeBox(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId,
  options: DynamicFrameOptions,
  stroke: number,
  borderColor: string
): void {
  const badgePosition = options.badgePosition || "top-middle";
  const badges = calculateBadgeBounds(
    width,
    height,
    badgePosition,
    style,
    false,
    options.marginPercent,
    options.badgeScale,
    options.logoFreePos,
    options.reviewFreePos,
    options.logoRotation,
    options.reviewRotation
  );

  if (badges.length > 0) {
    const b = badges[0];
    renderLogoBadgeBox(
      ctx,
      width,
      height,
      b.x,
      b.y,
      b.width,
      b.height,
      borderColor,
      stroke,
      options.logoAsset,
      options.useWhiteLogo,
      b.rotation,
      options.shadow
    );
  }
}

/**
 * Renders the integrated White Capsule Badge Box containing the Biqolpo logo.
 */
function renderLogoBadgeBox(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  x: number,
  y: number,
  w: number,
  h: number,
  borderColor: string,
  stroke: number,
  logoAsset?: LogoAsset | null,
  useWhite = false,
  rotation = 0,
  shadow?: LogoShadowConfig
): void {
  ctx.save();

  if (rotation !== 0) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  // Resolution-independent custom shadow, or default subtle capsule shadow
  if (shadow && shadow.enabled) {
    applyCanvasShadow(ctx, canvasWidth, canvasHeight, shadow);
  } else {
    ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
    ctx.shadowBlur = Math.max(3, Math.round(h * 0.12));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(1, Math.round(h * 0.04));
  }

  // Fill White Capsule & Stroke Border
  const pillRadius = Math.round(h / 2);
  drawRoundRectPath(ctx, x, y, w, h, pillRadius);
  ctx.fillStyle = useWhite ? "#111827" : "#FFFFFF";
  ctx.fill();

  resetCanvasShadow(ctx);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = stroke;
  ctx.stroke();

  // Draw Biqolpo Logo inside capsule
  if (logoAsset && logoAsset.loaded && logoAsset.bitmap) {
    const padX = Math.round(w * 0.12);
    const padY = Math.round(h * 0.16);
    const targetW = w - padX * 2;
    const targetH = h - padY * 2;

    const intrinsicW = logoAsset.width || 5948;
    const intrinsicH = logoAsset.height || 1720;
    const aspect = intrinsicW / intrinsicH;

    let lw = targetW;
    let lh = lw / aspect;
    if (lh > targetH) {
      lh = targetH;
      lw = lh * aspect;
    }

    const lx = x + Math.round((w - lw) / 2);
    const ly = y + Math.round((h - lh) / 2);

    ctx.drawImage(logoAsset.bitmap, lx, ly, lw, lh);
  }

  ctx.restore();
}

/**
 * Renders the vector "Customer Review" capsule badge box with typography and sunburst rays.
 */
function renderCustomerReviewBadgeBox(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  x: number,
  y: number,
  w: number,
  h: number,
  borderColor: string,
  stroke: number,
  rotation = 0,
  shadow?: LogoShadowConfig,
  badgeText?: string
): void {
  ctx.save();

  if (rotation !== 0) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  // Resolution-independent custom shadow, or default subtle capsule shadow
  if (shadow && shadow.enabled) {
    applyCanvasShadow(ctx, canvasWidth, canvasHeight, shadow);
  } else {
    ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
    ctx.shadowBlur = Math.max(3, Math.round(h * 0.12));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(1, Math.round(h * 0.04));
  }

  // Fill White Capsule & Stroke Border
  const pillRadius = Math.round(h / 2);
  drawRoundRectPath(ctx, x, y, w, h, pillRadius);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  const isWhiteBorder = borderColor.toUpperCase() === "#FFFFFF" || borderColor.toUpperCase() === "#FFF";
  const contentColor = isWhiteBorder ? "#0F172A" : borderColor;
  const strokeColor = isWhiteBorder ? "#CBD5E1" : borderColor;

  resetCanvasShadow(ctx);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = stroke;
  ctx.stroke();

  // Customizable badge text (supports Latin & Bangla scripts)
  const label = (badgeText ?? "Customer Review").trim() || "Customer Review";
  const maxContentW = w - pillRadius * 1.4;
  let fontSize = Math.max(11, Math.round(h * 0.40));
  const fontFamily = '"Plus Jakarta Sans", "Noto Sans Bengali", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.font = `800 ${fontSize}px ${fontFamily}`;
  let textMetrics = ctx.measureText(label);
  while (textMetrics.width > maxContentW * 0.68 && fontSize > 9) {
    fontSize -= 1;
    ctx.font = `800 ${fontSize}px ${fontFamily}`;
    textMetrics = ctx.measureText(label);
  }

  ctx.fillStyle = contentColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const centerX = x + Math.round(w / 2);
  const centerY = y + Math.round(h / 2);
  ctx.fillText(label, centerX, centerY + 1);

  // Radiant accent rays on left & right
  const halfTextW = textMetrics.width / 2;
  const rayGap = Math.max(6, Math.round(h * 0.14));
  const rayLen = Math.max(5, Math.round(h * 0.16));
  const rayStroke = Math.max(1.8, Math.round(stroke * 0.9));

  ctx.lineWidth = rayStroke;
  ctx.lineCap = "round";
  ctx.strokeStyle = contentColor;

  // Left rays \ - /
  const leftX = centerX - halfTextW - rayGap;
  ctx.beginPath();
  // Horizontal middle ray
  ctx.moveTo(leftX, centerY);
  ctx.lineTo(leftX - rayLen, centerY);
  // Top angled ray \
  ctx.moveTo(leftX + Math.round(rayLen * 0.2), centerY - Math.round(rayLen * 0.4));
  ctx.lineTo(leftX - Math.round(rayLen * 0.7), centerY - Math.round(rayLen * 0.8));
  // Bottom angled ray /
  ctx.moveTo(leftX + Math.round(rayLen * 0.2), centerY + Math.round(rayLen * 0.4));
  ctx.lineTo(leftX - Math.round(rayLen * 0.7), centerY + Math.round(rayLen * 0.8));
  ctx.stroke();

  // Right rays / - \
  const rightX = centerX + halfTextW + rayGap;
  ctx.beginPath();
  // Horizontal middle ray
  ctx.moveTo(rightX, centerY);
  ctx.lineTo(rightX + rayLen, centerY);
  // Top angled ray /
  ctx.moveTo(rightX - Math.round(rayLen * 0.2), centerY - Math.round(rayLen * 0.4));
  ctx.lineTo(rightX + Math.round(rayLen * 0.7), centerY - Math.round(rayLen * 0.8));
  // Bottom angled ray \
  ctx.moveTo(rightX - Math.round(rayLen * 0.2), centerY + Math.round(rayLen * 0.4));
  ctx.lineTo(rightX + Math.round(rayLen * 0.7), centerY + Math.round(rayLen * 0.8));
  ctx.stroke();

  ctx.restore();
}

/**
 * Design: Clean Border
 */
function renderCleanBorder(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  stroke: number,
  minDim: number,
  accentColor?: string | null
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const radius = Math.round(minDim * 0.015);

  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.006));

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = stroke;
  drawRoundRectPath(ctx, x, y, w, h, radius);
  ctx.stroke();

  resetCanvasShadow(ctx);
  const dotSize = Math.max(2.5, minDim * 0.004);
  ctx.fillStyle = accentColor || "rgba(255, 255, 255, 0.95)";

  const corners = [
    { cx: x, cy: y },
    { cx: x + w, cy: y },
    { cx: x, cy: y + h },
    { cx: x + w, cy: y + h },
  ];

  corners.forEach(({ cx, cy }) => {
    ctx.beginPath();
    ctx.arc(cx, cy, dotSize, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Design: Double Border
 */
function renderDoubleBorder(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number,
  accentColor?: string | null
): void {
  const gap = Math.round(minDim * 0.016);
  const x1 = margin;
  const y1 = margin;
  const w1 = width - margin * 2;
  const h1 = height - margin * 2;

  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = Math.max(2, Math.round(minDim * 0.005));

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = strokeThick;
  ctx.strokeRect(x1, y1, w1, h1);

  const x2 = x1 + gap;
  const y2 = y1 + gap;
  const w2 = w1 - gap * 2;
  const h2 = h1 - gap * 2;

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = strokeThin;
  ctx.strokeRect(x2, y2, w2, h2);
  resetCanvasShadow(ctx);
}

/**
 * Design: Corner Accent
 */
function renderCornerAccent(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  stroke: number,
  minDim: number,
  accentColor?: string | null
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const armLength = Math.round(minDim * 0.07);
  const accentThick = Math.round(stroke * 2.5);

  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.005));

  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = Math.max(1, Math.round(stroke * 0.75));
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = accentThick;
  ctx.lineCap = "square";

  ctx.beginPath();
  ctx.moveTo(x, y + armLength);
  ctx.lineTo(x, y);
  ctx.lineTo(x + armLength, y);

  ctx.moveTo(x + w - armLength, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + armLength);

  ctx.moveTo(x, y + h - armLength);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + armLength, y + h);

  ctx.moveTo(x + w - armLength, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - armLength);
  ctx.stroke();
  resetCanvasShadow(ctx);
}

/**
 * Design: Premium Frame
 */
function renderPremiumFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number,
  accentColor?: string | null
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const notch = Math.round(minDim * 0.024);

  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.006));

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = strokeThick;

  ctx.beginPath();
  ctx.moveTo(x + notch, y);
  ctx.lineTo(x + w - notch, y);
  ctx.lineTo(x + w, y + notch);
  ctx.lineTo(x + w, y + h - notch);
  ctx.lineTo(x + w - notch, y + h);
  ctx.lineTo(x + notch, y + h);
  ctx.lineTo(x, y + h - notch);
  ctx.lineTo(x, y + notch);
  ctx.closePath();
  ctx.stroke();

  const innerMargin = margin + Math.round(minDim * 0.014);
  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = strokeThin;
  ctx.strokeRect(innerMargin, innerMargin, width - innerMargin * 2, height - innerMargin * 2);
  resetCanvasShadow(ctx);
}

/**
 * Design: Minimal Offset
 */
function renderMinimalOffset(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number,
  accentColor?: string | null
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const offset = Math.round(minDim * 0.015);

  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.005));

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = strokeThick;
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = accentColor || "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = strokeThin;
  ctx.beginPath();
  ctx.moveTo(x + w, y + offset);
  ctx.lineTo(x + w + offset, y + offset);
  ctx.lineTo(x + w + offset, y + h + offset);
  ctx.lineTo(x + offset, y + h + offset);
  ctx.lineTo(x + offset, y + h);
  ctx.stroke();
  resetCanvasShadow(ctx);
}
