import { describe, expect, it } from "vitest";
import { calculateLogoBounds, renderLogo } from "../src/core/logo-renderer.ts";
import type { LogoAsset, LogoPlacement, LogoSide } from "../src/types/index.ts";

type DrawImageArgs = [CanvasImageSource, number, number, number, number];

interface MockLogoContext {
  save: () => void;
  restore: () => void;
  drawImage: (...args: DrawImageArgs) => void;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: string;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
}

function createMockContext(onDrawImage?: (args: DrawImageArgs) => void): MockLogoContext {
  const ctxState = {
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  };

  return {
    save: () => {},
    restore: () => {},
    drawImage: (...args: DrawImageArgs) => {
      onDrawImage?.(args);
    },
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    get shadowColor() {
      return ctxState.shadowColor;
    },
    set shadowColor(val: string) {
      ctxState.shadowColor = val;
    },
    get shadowBlur() {
      return ctxState.shadowBlur;
    },
    set shadowBlur(val: number) {
      ctxState.shadowBlur = val;
    },
    get shadowOffsetX() {
      return ctxState.shadowOffsetX;
    },
    set shadowOffsetX(val: number) {
      ctxState.shadowOffsetX = val;
    },
    get shadowOffsetY() {
      return ctxState.shadowOffsetY;
    },
    set shadowOffsetY(val: number) {
      ctxState.shadowOffsetY = val;
    },
  };
}

function asCanvasCtx(mock: MockLogoContext): CanvasRenderingContext2D {
  return mock as unknown as CanvasRenderingContext2D;
}

describe("Independent Logo Renderer", () => {
  const dummyBitmap = {} as unknown as ImageBitmap;
  const mockLogo: LogoAsset = {
    id: "biqolpo",
    name: "Biqolpo Logo",
    width: 5948,
    height: 1720,
    bitmap: dummyBitmap,
    loaded: true,
  };

  const placements: (LogoPlacement | LogoSide)[] = [
    "left-top",
    "right-top",
    "center-top",
    "top-middle",
    "left-bottom",
    "right-bottom",
    "center-bottom",
    "bottom-middle",
    "left",
    "right",
    "left-middle",
    "right-middle",
  ];

  it("should safely ignore unloaded logo without error", () => {
    const ctx = createMockContext();
    expect(() =>
      renderLogo({
        ctx: asCanvasCtx(ctx),
        canvasWidth: 2000,
        canvasHeight: 2000,
        logo: { ...mockLogo, loaded: false, bitmap: null },
        placement: "left-bottom",
        scale: 0.26,
        offsetXPercent: 3.5,
        offsetYPercent: 3.5,
      })
    ).not.toThrow();
  });

  placements.forEach((placement) => {
    it(`should position logo within canvas boundaries for "${placement}" placement`, () => {
      const drawnCalls: DrawImageArgs[] = [];
      const ctx = createMockContext((args) => {
        drawnCalls.push(args);
      });

      const canvasWidth = 4000;
      const canvasHeight = 3000;

      renderLogo({
        ctx: asCanvasCtx(ctx),
        canvasWidth,
        canvasHeight,
        logo: mockLogo,
        placement,
        scale: 0.25,
        offsetXPercent: 3.5,
        offsetYPercent: 3.5,
      });

      expect(drawnCalls.length).toBe(1);
      const [, drawX, drawY, logoW, logoH] = drawnCalls[0];

      // Logo dimensions must be positive
      expect(logoW).toBeGreaterThan(0);
      expect(logoH).toBeGreaterThan(0);

      // Coordinates must be within canvas
      expect(drawX).toBeGreaterThanOrEqual(0);
      expect(drawY).toBeGreaterThanOrEqual(0);
      expect(drawX + logoW).toBeLessThanOrEqual(canvasWidth);
      expect(drawY + logoH).toBeLessThanOrEqual(canvasHeight);
    });
  });

  it("should render at custom free drag position", () => {
    const drawnCalls: DrawImageArgs[] = [];
    const ctx = createMockContext((args) => {
      drawnCalls.push(args);
    });

    const canvasWidth = 2000;
    const canvasHeight = 2000;

    renderLogo({
      ctx: asCanvasCtx(ctx),
      canvasWidth,
      canvasHeight,
      logo: mockLogo,
      placement: "right-bottom",
      freePosition: { xPercent: 50, yPercent: 50 },
      scale: 0.2,
      offsetXPercent: 3.5,
      offsetYPercent: 3.5,
    });

    expect(drawnCalls.length).toBe(1);
    const [, drawX, drawY, logoW, logoH] = drawnCalls[0];
    // Center of logo should be near (1000, 1000)
    const centerX = drawX + logoW / 2;
    const centerY = drawY + logoH / 2;
    expect(Math.abs(centerX - 1000)).toBeLessThan(5);
    expect(Math.abs(centerY - 1000)).toBeLessThan(5);
  });

  it("should apply shadow properties when shadow is enabled", () => {
    let shadowColorAtDraw = "";
    let blurAtDraw = 0;
    const ctx = createMockContext(() => {
      shadowColorAtDraw = ctx.shadowColor;
      blurAtDraw = ctx.shadowBlur;
    });

    renderLogo({
      ctx: asCanvasCtx(ctx),
      canvasWidth: 2000,
      canvasHeight: 2000,
      logo: mockLogo,
      placement: "right-bottom",
      scale: 0.25,
      offsetXPercent: 3.5,
      offsetYPercent: 3.5,
      shadow: {
        enabled: true,
        color: "#000000",
        blur: 16,
        offsetX: 0,
        offsetY: 6,
        opacity: 0.8,
      },
    });

    // At 2000x2000 (scale = 2.0), blur=16 becomes 32 during draw, then resets cleanly
    expect(blurAtDraw).toBe(32);
    expect(shadowColorAtDraw).toBe("rgba(0, 0, 0, 0.8)");
    expect(ctx.shadowBlur).toBe(0);
    expect(ctx.shadowColor).toBe("transparent");
  });

  it("should scale custom shadow blur proportionally across resolutions", () => {
    const captureBlurAtDraw = (width: number, height: number): number => {
      let blurAtDraw = 0;
      const ctx = createMockContext(() => {
        blurAtDraw = ctx.shadowBlur;
      });
      renderLogo({
        ctx: asCanvasCtx(ctx),
        canvasWidth: width,
        canvasHeight: height,
        logo: mockLogo,
        placement: "right-bottom",
        scale: 0.25,
        offsetXPercent: 3.5,
        offsetYPercent: 3.5,
        shadow: {
          enabled: true,
          color: "#000000",
          blur: 20,
          offsetX: 0,
          offsetY: 4,
          opacity: 0.7,
        },
      });
      return blurAtDraw;
    };

    const smallBlur = captureBlurAtDraw(1000, 750);
    const largeBlur = captureBlurAtDraw(4000, 3000);
    expect(largeBlur).toBe(smallBlur * 4);
  });

  it("calculateLogoBounds should return valid bounding box", () => {
    const bounds = calculateLogoBounds(
      1920,
      1080,
      mockLogo,
      0.25,
      "left-top",
      null,
      3.5,
      3.5
    );

    expect(bounds.width).toBeGreaterThan(0);
    expect(bounds.height).toBeGreaterThan(0);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
  });
});
