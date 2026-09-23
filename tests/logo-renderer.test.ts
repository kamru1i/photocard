import { describe, expect, it } from "vitest";
import { calculateLogoBounds, renderLogo } from "../src/core/logo-renderer.ts";
import type { LogoAsset, LogoPlacement, LogoSide } from "../src/types/index.ts";

function createMockContext(onDrawImage?: (args: any[]) => void) {
  const ctxState = {
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  };

  return {
    save: () => {},
    restore: () => {},
    drawImage: (...args: any[]) => {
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
  } as unknown as CanvasRenderingContext2D;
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
        ctx,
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
      let drawnArgs: any[] | null = null;
      const ctx = createMockContext((args) => {
        drawnArgs = args;
      });

      const canvasWidth = 4000;
      const canvasHeight = 3000;

      renderLogo({
        ctx,
        canvasWidth,
        canvasHeight,
        logo: mockLogo,
        placement,
        scale: 0.25,
        offsetXPercent: 3.5,
        offsetYPercent: 3.5,
      });

      if (!drawnArgs) {
        throw new Error("drawImage was not called");
      }

      const [, drawX, drawY, logoW, logoH] = drawnArgs as [any, number, number, number, number];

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
    let drawnArgs: any[] | null = null;
    const ctx = createMockContext((args) => {
      drawnArgs = args;
    });

    const canvasWidth = 2000;
    const canvasHeight = 2000;

    renderLogo({
      ctx,
      canvasWidth,
      canvasHeight,
      logo: mockLogo,
      placement: "right-bottom",
      freePosition: { xPercent: 50, yPercent: 50 },
      scale: 0.2,
      offsetXPercent: 3.5,
      offsetYPercent: 3.5,
    });

    expect(drawnArgs).not.toBeNull();
    const [, drawX, drawY, logoW, logoH] = (drawnArgs as unknown) as [any, number, number, number, number];
    // Center of logo should be near (1000, 1000)
    const centerX = drawX + logoW / 2;
    const centerY = drawY + logoH / 2;
    expect(Math.abs(centerX - 1000)).toBeLessThan(5);
    expect(Math.abs(centerY - 1000)).toBeLessThan(5);
  });

  it("should apply shadow properties when shadow is enabled", () => {
    let capturedShadowColor = "";
    let capturedBlur = 0;
    const ctx = createMockContext();
    // Intercept property set
    Object.defineProperty(ctx, "shadowColor", {
      set: (val: string) => {
        capturedShadowColor = val;
      },
      get: () => capturedShadowColor,
    });
    Object.defineProperty(ctx, "shadowBlur", {
      set: (val: number) => {
        capturedBlur = val;
      },
      get: () => capturedBlur,
    });

    renderLogo({
      ctx,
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

    expect(capturedBlur).toBeGreaterThan(0);
    expect(capturedShadowColor).toContain("rgba(0, 0, 0,");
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
