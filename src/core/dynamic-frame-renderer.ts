import type { FrameStyleId } from "../types/index.ts";

/**
 * Renders a resolution-independent, mathematically scalable dynamic decorative frame
 * directly onto a 2D canvas context.
 */
export function renderDynamicFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  style: FrameStyleId
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const minDim = Math.min(width, height);
  const baseMargin = Math.round(minDim * 0.04); // 4% inset
  const strokeThick = Math.max(2, Math.round(minDim * 0.0035));
  const strokeThin = Math.max(1, Math.round(minDim * 0.0016));

  switch (style) {
    case "clean":
      renderCleanBorder(ctx, width, height, baseMargin, strokeThick, minDim);
      break;
    case "double":
      renderDoubleBorder(ctx, width, height, baseMargin, strokeThick, strokeThin, minDim);
      break;
    case "corner-accent":
      renderCornerAccent(ctx, width, height, baseMargin, strokeThick, minDim);
      break;
    case "premium":
      renderPremiumFrame(ctx, width, height, baseMargin, strokeThick, strokeThin, minDim);
      break;
    case "offset":
      renderMinimalOffset(ctx, width, height, baseMargin, strokeThick, strokeThin, minDim);
      break;
  }

  ctx.restore();
}

/**
 * Design 1: Clean Border
 * Minimal single border with balanced thickness, subtle outer shadow, and corner dot accents.
 */
function renderCleanBorder(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  stroke: number,
  minDim: number
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const radius = Math.round(minDim * 0.015);

  // Outer subtle dark drop shadow on the frame line for high contrast over light & dark photos
  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.006));

  // Main rounded rectangle border
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = stroke;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.stroke();

  // Corner subtle diamond accents
  ctx.shadowColor = "transparent";
  const dotSize = Math.max(2.5, minDim * 0.004);
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";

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
 * Design 2: Double Border
 * Outer thin line with inner delicate hairline and clean proportional spacing.
 */
function renderDoubleBorder(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number
): void {
  const gap = Math.round(minDim * 0.016); // spacing between lines

  // Outer Line
  const x1 = margin;
  const y1 = margin;
  const w1 = width - margin * 2;
  const h1 = height - margin * 2;

  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = Math.max(2, Math.round(minDim * 0.005));

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = strokeThick;
  ctx.strokeRect(x1, y1, w1, h1);

  // Inner Line
  const x2 = x1 + gap;
  const y2 = y1 + gap;
  const w2 = w1 - gap * 2;
  const h2 = h1 - gap * 2;

  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = strokeThin;
  ctx.strokeRect(x2, y2, w2, h2);
}

/**
 * Design 3: Corner Accent
 * Minimal perimeter border with bold geometric L-bracket corner marks.
 */
function renderCornerAccent(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  stroke: number,
  minDim: number
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const armLength = Math.round(minDim * 0.07);
  const accentThick = Math.round(stroke * 2.5);

  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.005));

  // Light base perimeter line
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = Math.max(1, Math.round(stroke * 0.75));
  ctx.strokeRect(x, y, w, h);

  // Bold L-bracket corners
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = accentThick;
  ctx.lineCap = "square";

  ctx.beginPath();
  // Top-Left
  ctx.moveTo(x, y + armLength);
  ctx.lineTo(x, y);
  ctx.lineTo(x + armLength, y);

  // Top-Right
  ctx.moveTo(x + w - armLength, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + armLength);

  // Bottom-Left
  ctx.moveTo(x, y + h - armLength);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + armLength, y + h);

  // Bottom-Right
  ctx.moveTo(x + w - armLength, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - armLength);

  ctx.stroke();
}

/**
 * Design 4: Premium Frame
 * Layered luxury card treatment with nested notched borders and refined corner brackets.
 */
function renderPremiumFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const notch = Math.round(minDim * 0.024);

  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.006));

  // Outer border with notched corners
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = strokeThick;

  ctx.beginPath();
  // Top edge
  ctx.moveTo(x + notch, y);
  ctx.lineTo(x + w - notch, y);
  ctx.lineTo(x + w, y + notch);
  // Right edge
  ctx.lineTo(x + w, y + h - notch);
  ctx.lineTo(x + w - notch, y + h);
  // Bottom edge
  ctx.lineTo(x + notch, y + h);
  ctx.lineTo(x, y + h - notch);
  // Left edge
  ctx.lineTo(x, y + notch);
  ctx.closePath();
  ctx.stroke();

  // Nested delicate inner line
  const innerMargin = margin + Math.round(minDim * 0.014);
  const ix = innerMargin;
  const iy = innerMargin;
  const iw = width - innerMargin * 2;
  const ih = height - innerMargin * 2;

  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = strokeThin;
  ctx.strokeRect(ix, iy, iw, ih);
}

/**
 * Design 5: Minimal Offset
 * Modern editorial offset frame with asymmetric floating border lines.
 */
function renderMinimalOffset(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  margin: number,
  strokeThick: number,
  strokeThin: number,
  minDim: number
): void {
  const x = margin;
  const y = margin;
  const w = width - margin * 2;
  const h = height - margin * 2;
  const offset = Math.round(minDim * 0.015);

  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = Math.max(3, Math.round(minDim * 0.005));

  // Base frame
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = strokeThick;
  ctx.strokeRect(x, y, w, h);

  // Offset shadow-line (asymmetric bottom-right offset)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = strokeThin;
  ctx.beginPath();
  // Top-right corner extension
  ctx.moveTo(x + w, y + offset);
  ctx.lineTo(x + w + offset, y + offset);
  ctx.lineTo(x + w + offset, y + h + offset);
  ctx.lineTo(x + offset, y + h + offset);
  ctx.lineTo(x + offset, y + h);
  ctx.stroke();
}
