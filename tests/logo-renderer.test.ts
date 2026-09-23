import { describe, expect, it } from "vitest";
import { renderLogo } from "../src/core/logo-renderer.ts";
import type { LogoAsset, LogoPlacement, LogoSide } from "../src/types/index.ts";

function createMockContext(onDrawImage?: (args: any[]) => void) {
  return {
    save: () => {},
    restore: () => {},
    drawImage: (...args: any[]) => {
      onDrawImage?.(args);
    },
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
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
    "left-bottom",
    "right-bottom",
    "center-bottom",
    "left",
    "right",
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
});
