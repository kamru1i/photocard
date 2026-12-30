import { describe, expect, it } from "vitest";
import {
  calculateBadgeBounds,
  renderDynamicFrame,
} from "../src/core/dynamic-frame-renderer.ts";
import { FRAME_STYLES } from "../src/config/frame-styles.ts";
import type { BadgePosition, FrameStyleId, LogoAsset } from "../src/types/index.ts";

interface MockFrameContext {
  calls: string[];
  shadowBlurs: number[];
  shadowColors: string[];
  save: () => void;
  restore: () => void;
  translate: (x: number, y: number) => void;
  rotate: (rad: number) => void;
  beginPath: () => void;
  closePath: () => void;
  stroke: () => void;
  fill: () => void;
  rect: (x: number, y: number, w: number, h: number) => void;
  roundRect: (x: number, y: number, w: number, h: number, r: number) => void;
  strokeRect: (x: number, y: number, w: number, h: number) => void;
  fillRect: (x: number, y: number, w: number, h: number) => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  arc: (x: number, y: number, r: number, sa: number, ea: number) => void;
  measureText: (text: string) => { width: number };
  fillText: (text: string, x: number, y: number) => void;
  drawImage: () => void;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: string;
  strokeStyle: string;
  fillStyle: string;
  lineWidth: number;
  lineCap: string;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  font: string;
  textAlign: string;
  textBaseline: string;
}

// Mock Canvas 2D context for headless unit testing
function createMockContext(): MockFrameContext {
  const calls: string[] = [];
  const shadowBlurs: number[] = [];
  const shadowColors: string[] = [];
  let _shadowBlur = 0;
  let _shadowColor = "";

  return {
    calls,
    shadowBlurs,
    shadowColors,
    save: () => calls.push("save"),
    restore: () => calls.push("restore"),
    translate: (x: number, y: number) => calls.push(`translate(${x},${y})`),
    rotate: (rad: number) => calls.push(`rotate(${rad})`),
    beginPath: () => calls.push("beginPath"),
    closePath: () => calls.push("closePath"),
    stroke: () => calls.push("stroke"),
    fill: () => calls.push("fill"),
    rect: (x: number, y: number, w: number, h: number) =>
      calls.push(`rect(${x},${y},${w},${h})`),
    roundRect: (x: number, y: number, w: number, h: number, r: number) =>
      calls.push(`roundRect(${x},${y},${w},${h},${r})`),
    strokeRect: (x: number, y: number, w: number, h: number) =>
      calls.push(`strokeRect(${x},${y},${w},${h})`),
    fillRect: (x: number, y: number, w: number, h: number) =>
      calls.push(`fillRect(${x},${y},${w},${h})`),
    moveTo: (x: number, y: number) => calls.push(`moveTo(${x},${y})`),
    lineTo: (x: number, y: number) => calls.push(`lineTo(${x},${y})`),
    arc: (x: number, y: number, r: number, sa: number, ea: number) =>
      calls.push(`arc(${x},${y},${r},${sa},${ea})`),
    measureText: (text: string) => ({ width: text.length * 10 }),
    fillText: (text: string, x: number, y: number) =>
      calls.push(`fillText(${text},${x},${y})`),
    drawImage: () => calls.push("drawImage"),
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    lineCap: "",
    get shadowColor() {
      return _shadowColor;
    },
    set shadowColor(val: string) {
      _shadowColor = val;
      shadowColors.push(val);
    },
    get shadowBlur() {
      return _shadowBlur;
    },
    set shadowBlur(val: number) {
      _shadowBlur = val;
      shadowBlurs.push(val);
    },
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
  };
}

function asCanvasCtx(mock: MockFrameContext): CanvasRenderingContext2D {
  return mock as unknown as CanvasRenderingContext2D;
}

describe("Dynamic Frame Renderer", () => {
  const allStyleIds: FrameStyleId[] = [
    "none",
    "delivery-update",
    "customer-review",
    "delivery-emerald",
    "delivery-white",
    "delivery-midnight",
    "delivery-double",
    "customer-review-emerald",
    "customer-review-white",
    "customer-review-midnight",
    "customer-review-double",
    "clean",
    "double",
    "corner-accent",
    "premium",
    "offset",
  ];

  const dummyLogo: LogoAsset = {
    id: "biqolpo",
    name: "Biqolpo",
    width: 600,
    height: 180,
    bitmap: {} as ImageBitmap,
    loaded: true,
  };

  it("should have all official and variation frame styles registered", () => {
    const registeredIds = FRAME_STYLES.map((s) => s.id);
    allStyleIds.forEach((id) => {
      expect(registeredIds).toContain(id);
    });
  });

  allStyleIds.forEach((style) => {
    it(`should render "${style}" frame on square aspect ratio (2000x2000)`, () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 2000, 2000, style, {
          badgePosition: "top-middle",
          logoAsset: dummyLogo,
        })
      ).not.toThrow();
    });

    it(`should render "${style}" frame on 4:3 landscape (4032x3024)`, () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 4032, 3024, style, {
          badgePosition: "bottom-middle",
          logoAsset: dummyLogo,
        })
      ).not.toThrow();
    });

    it(`should render "${style}" frame on 9:16 portrait (1080x1920)`, () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 1080, 1920, style, {
          badgePosition: "left-middle",
          logoAsset: dummyLogo,
        })
      ).not.toThrow();
    });

    it(`should render "${style}" frame on extreme panoramic (3840x1080)`, () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 3840, 1080, style, {
          badgePosition: "right-middle",
          logoAsset: dummyLogo,
        })
      ).not.toThrow();
    });
  });

  describe("Official Delivery Update Frame", () => {
    const badgePositions: BadgePosition[] = [
      "top-middle",
      "bottom-middle",
      "left-middle",
      "right-middle",
      "left-top",
      "right-top",
      "left-bottom",
      "right-bottom",
    ];

    badgePositions.forEach((pos) => {
      it(`should calculate valid badge bounds for position "${pos}"`, () => {
        const bounds = calculateBadgeBounds(2400, 1800, pos, "delivery-update");
        expect(bounds.length).toBe(1);
        const b = bounds[0];
        expect(b.width).toBeGreaterThan(50);
        expect(b.height).toBeGreaterThan(20);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(2400);
        expect(b.y + b.height).toBeLessThanOrEqual(1800);
      });
    });
  });

  describe("Official Customer Review Frame & Variations", () => {
    const reviewStyles: FrameStyleId[] = [
      "customer-review",
      "customer-review-emerald",
      "customer-review-white",
      "customer-review-midnight",
      "customer-review-double",
    ];

    reviewStyles.forEach((style) => {
      it(`should calculate 2 badge bounds (logo + review text) for "${style}"`, () => {
        const bounds = calculateBadgeBounds(2000, 2000, "top-middle", style, false);
        expect(bounds.length).toBe(2);
        expect(bounds[0].type).toBe("logo");
        expect(bounds[1].type).toBe("review");
      });
    });

    it("should swap positions when swap is enabled", () => {
      const normalBounds = calculateBadgeBounds(2000, 2000, "top-middle", "customer-review", false);
      const swappedBounds = calculateBadgeBounds(2000, 2000, "top-middle", "customer-review", true);

      // In top-middle, normal logo is at top (y near 0), review is at bottom
      expect(normalBounds[0].y).toBeLessThan(normalBounds[1].y);
      // When swapped, logo is at bottom and review is at top
      expect(swappedBounds[0].y).toBeGreaterThan(swappedBounds[1].y);
    });

    it("should render Customer Review frame with text and sunburst rays without error", () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 3000, 2000, "customer-review", {
          badgePosition: "top-middle",
          logoAsset: dummyLogo,
          customerReviewSwap: false,
        })
      ).not.toThrow();
      expect(ctx.calls).toContain("beginPath");
      expect(ctx.calls).toContain("fill");
    });

    it("should render modern white customer review with dark text contrast without error", () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 3000, 2000, "customer-review-white", {
          badgePosition: "top-middle",
          logoAsset: dummyLogo,
        })
      ).not.toThrow();
    });

    it("should render double line customer review without error", () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 3000, 2000, "customer-review-double", {
          badgePosition: "bottom-middle",
          logoAsset: dummyLogo,
        })
      ).not.toThrow();
    });
  });

  describe("Free Drag & Drop Positioning", () => {
    it("should position logo and review badges independently at free drag coordinates", () => {
      const bounds = calculateBadgeBounds(
        2000,
        2000,
        "top-middle",
        "customer-review",
        false,
        3.5,
        0.28,
        { xPercent: 30, yPercent: 40 }, // Logo at (30%, 40%)
        { xPercent: 75, yPercent: 85 }  // Review at (75%, 85%)
      );

      expect(bounds.length).toBe(2);
      const logo = bounds[0];
      const review = bounds[1];

      // Logo center should be at approx 30% of 2000 = 600, 40% of 2000 = 800
      const logoCenterX = logo.x + logo.width / 2;
      const logoCenterY = logo.y + logo.height / 2;
      expect(Math.abs(logoCenterX - 600)).toBeLessThanOrEqual(2);
      expect(Math.abs(logoCenterY - 800)).toBeLessThanOrEqual(2);

      // Review center should be at approx 75% of 2000 = 1500, 85% of 2000 = 1700
      const reviewCenterX = review.x + review.width / 2;
      const reviewCenterY = review.y + review.height / 2;
      expect(Math.abs(reviewCenterX - 1500)).toBeLessThanOrEqual(2);
      expect(Math.abs(reviewCenterY - 1700)).toBeLessThanOrEqual(2);
    });

    it("should support free dragging for delivery frames and minimal frames", () => {
      const bounds = calculateBadgeBounds(
        2000,
        2000,
        "top-middle",
        "clean",
        false,
        3.5,
        0.28,
        { xPercent: 60, yPercent: 70 }
      );

      expect(bounds.length).toBe(1);
      const logo = bounds[0];
      const logoCenterX = logo.x + logo.width / 2;
      const logoCenterY = logo.y + logo.height / 2;
      expect(Math.abs(logoCenterX - 1200)).toBeLessThanOrEqual(2);
      expect(Math.abs(logoCenterY - 1400)).toBeLessThanOrEqual(2);
    });
  });

  describe("Clean Photo State (None)", () => {
    it("should return empty badge bounds for frame style 'none'", () => {
      const bounds = calculateBadgeBounds(2000, 2000, "top-middle", "none");
      expect(bounds).toEqual([]);
    });

    it("should not draw any frame elements when style is 'none'", () => {
      const ctx = createMockContext();
      renderDynamicFrame(asCanvasCtx(ctx), 2000, 2000, "none");
      expect(ctx.calls.length).toBe(0);
    });
  });

  describe("Dynamic Frame Resize & Edge Margin Controls", () => {
    it("should increase badge inset when frame margin is increased (e.g. 2% to 6%)", () => {
      const tightBounds = calculateBadgeBounds(2000, 2000, "top-middle", "delivery-update", false, 2.0);
      const wideBounds = calculateBadgeBounds(2000, 2000, "top-middle", "delivery-update", false, 6.0);

      // In top-middle, a larger marginPercent pushes the badge further down into the canvas
      expect(wideBounds[0].y).toBeGreaterThan(tightBounds[0].y);
    });

    it("should scale badge box width and height when badgeScale is changed", () => {
      const smallBounds = calculateBadgeBounds(2000, 2000, "top-middle", "delivery-update", false, 3.5, 0.20);
      const largeBounds = calculateBadgeBounds(2000, 2000, "top-middle", "delivery-update", false, 3.5, 0.35);

      expect(largeBounds[0].width).toBeGreaterThan(smallBounds[0].width);
      expect(largeBounds[0].height).toBeGreaterThan(smallBounds[0].height);
    });

    it("should render dynamic frame with custom margin and stroke multiplier without errors", () => {
      const ctx = createMockContext();
      expect(() =>
        renderDynamicFrame(asCanvasCtx(ctx), 1920, 1080, "delivery-update", {
          badgePosition: "bottom-middle",
          logoAsset: dummyLogo,
          marginPercent: 5.5,
          strokeMultiplier: 1.8,
          badgeScale: 0.25,
        })
      ).not.toThrow();
    });

    it("should clamp badge bounds inside tiny canvases (e.g. 100x100)", () => {
      const bounds = calculateBadgeBounds(100, 100, "top-middle", "customer-review", false, 3.5, 0.45);
      expect(bounds.length).toBe(2);
      for (const b of bounds) {
        expect(b.width).toBeLessThanOrEqual(96);
        expect(b.height).toBeLessThanOrEqual(96);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(100);
        expect(b.y + b.height).toBeLessThanOrEqual(100);
      }
    });

    it("should apply custom shadow configuration proportionally to PhotoCard badges", () => {
      const ctx = createMockContext();
      renderDynamicFrame(asCanvasCtx(ctx), 2000, 2000, "delivery-update", {
        badgePosition: "top-middle",
        logoAsset: dummyLogo,
        shadow: {
          enabled: true,
          color: "#112233",
          blur: 20,
          offsetX: 0,
          offsetY: 5,
          opacity: 0.75,
        },
      });
      // At 2000x2000 (scale = 2.0), blur=20 becomes 40 and color becomes rgba(17, 34, 51, 0.75)
      expect(ctx.shadowBlurs).toContain(40);
      expect(ctx.shadowColors).toContain("rgba(17, 34, 51, 0.75)");
    });
  });

  describe("Badge Box Rotation & Vertical Edge Alignment", () => {
    it("should allow 90-degree rotated badge to sit directly on left-middle and right-middle borders", () => {
      const bounds = calculateBadgeBounds(
        2000,
        2000,
        "left-middle",
        "customer-review",
        false,
        3.5,
        0.28,
        null,
        null,
        270,
        90
      );

      expect(bounds.length).toBe(2);
      const logo = bounds.find((b) => b.type === "logo")!;
      const review = bounds.find((b) => b.type === "review")!;

      expect(logo.rotation).toBe(270);
      expect(review.rotation).toBe(90);

      // Unrotated badgeW is 739px (half-width 369.5px), whereas rotated 270/90 degrees has horizontal half-extent = badgeH / 2 (~81.5px).
      // Thus logoCenterX sits right at the left border (~84px) and reviewCenterX sits right at the right border (~1916px) without clipping!
      const logoCenterX = logo.x + logo.width / 2;
      const reviewCenterX = review.x + review.width / 2;
      expect(logoCenterX).toBeLessThan(90);
      expect(reviewCenterX).toBeGreaterThan(1910);
    });

    it("should apply canvas rotation transform when rendering rotated Logo and Customer Review badges", () => {
      const ctx = createMockContext();
      renderDynamicFrame(asCanvasCtx(ctx), 2000, 2000, "customer-review", {
        badgePosition: "left-middle",
        logoAsset: dummyLogo,
        logoRotation: 270,
        reviewRotation: 90,
      });

      const rotateCalls = ctx.calls.filter((c) => c.startsWith("rotate("));
      expect(rotateCalls.length).toBe(2);
    });
  });

  describe("Custom Brand Accent Color & Review Badge Text", () => {
    it("applies customAccentColor override to frame and badge styling", () => {
      const ctx = createMockContext();
      renderDynamicFrame(asCanvasCtx(ctx), 2000, 2000, "delivery-update", {
        badgePosition: "top-middle",
        logoAsset: dummyLogo,
        customAccentColor: "#6366F1",
      });
      expect(ctx.strokeStyle).toBe("#6366F1");
    });

    it("renders custom review badge text including Bangla text", () => {
      const ctx = createMockContext();
      renderDynamicFrame(asCanvasCtx(ctx), 2000, 2000, "customer-review", {
        badgePosition: "top-middle",
        logoAsset: dummyLogo,
        reviewBadgeText: "গ্রাহক রিভিউ",
      });
      const textCall = ctx.calls.find((c) => c.startsWith("fillText("));
      expect(textCall).toContain("গ্রাহক রিভিউ");
    });
  });
});
