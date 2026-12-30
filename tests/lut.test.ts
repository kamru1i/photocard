import { describe, expect, it } from "vitest";
import { createDefaultCurves, DEFAULT_ADJUSTMENTS } from "../src/config/frame-styles.ts";
import { interpolateCurveToLUT, isCurveIdentity } from "../src/image/curves.ts";
import { applyColorPipelineToImageData, getColorPipelineTables } from "../src/image/lut.ts";

describe("RGB Curves and Color Pipeline", () => {
  describe("Monotone Cubic Spline Curves", () => {
    it("identifies default curve as identity diagonal", () => {
      const defaultCurve = [
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ];
      expect(isCurveIdentity(defaultCurve)).toBe(true);

      const modifiedCurve = [
        { x: 0, y: 0 },
        { x: 128, y: 160 },
        { x: 255, y: 255 },
      ];
      expect(isCurveIdentity(modifiedCurve)).toBe(false);
    });

    it("evaluates identity curve to 1:1 mapping", () => {
      const lut = interpolateCurveToLUT([
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ]);
      expect(lut.length).toBe(256);
      for (let i = 0; i < 256; i++) {
        expect(lut[i]).toBe(i);
      }
    });

    it("evaluates S-curve smoothly and monotonically", () => {
      const sCurve = [
        { x: 0, y: 0 },
        { x: 64, y: 40 },
        { x: 192, y: 215 },
        { x: 255, y: 255 },
      ];
      const lut = interpolateCurveToLUT(sCurve);

      // Verify boundary points
      expect(lut[0]).toBe(0);
      expect(lut[255]).toBe(255);
      expect(lut[64]).toBe(40);
      expect(lut[192]).toBe(215);

      // Verify strict monotonicity (no reverse slope)
      for (let i = 1; i < 256; i++) {
        expect(lut[i]).toBeGreaterThanOrEqual(lut[i - 1]);
      }
    });
  });

  describe("Unified Color & Curves Pipeline Tables", () => {
    it("detects no adjustments on default state", () => {
      const tables = getColorPipelineTables(DEFAULT_ADJUSTMENTS, createDefaultCurves());
      expect(tables.hasAdjustments).toBe(false);

      for (let i = 0; i < 256; i++) {
        expect(tables.precomposedR[i]).toBe(i);
        expect(tables.precomposedG[i]).toBe(i);
        expect(tables.precomposedB[i]).toBe(i);
      }
    });

    it("modifies only red channel when Red curve is adjusted", () => {
      const curves = createDefaultCurves();
      curves.red = [
        { x: 0, y: 0 },
        { x: 128, y: 180 },
        { x: 255, y: 255 },
      ];

      const tables = getColorPipelineTables(DEFAULT_ADJUSTMENTS, curves);
      expect(tables.hasAdjustments).toBe(true);

      // Red channel should be lifted
      expect(tables.precomposedR[128]).toBe(180);
      // Green and Blue channels must remain unchanged (128)
      expect(tables.precomposedG[128]).toBe(128);
      expect(tables.precomposedB[128]).toBe(128);
    });

    it("modifies all channels when Master RGB curve is adjusted", () => {
      const curves = createDefaultCurves();
      curves.master = [
        { x: 0, y: 0 },
        { x: 128, y: 170 },
        { x: 255, y: 255 },
      ];

      const tables = getColorPipelineTables(DEFAULT_ADJUSTMENTS, curves);
      expect(tables.precomposedR[128]).toBe(170);
      expect(tables.precomposedG[128]).toBe(170);
      expect(tables.precomposedB[128]).toBe(170);
    });

    it("applies pipeline correctly to ImageData without modifying alpha", () => {
      const curves = createDefaultCurves();
      curves.red = [
        { x: 0, y: 0 },
        { x: 100, y: 150 },
        { x: 255, y: 255 },
      ];

      const tables = getColorPipelineTables({ ...DEFAULT_ADJUSTMENTS, warmth: 20 }, curves);
      const raw = new Uint8ClampedArray([
        100, 100, 100, 255,
        200, 200, 200, 255,
      ]);
      const imgData = { data: raw, width: 2, height: 1 } as ImageData;

      applyColorPipelineToImageData(imgData, tables);

      // Red should be boosted by curve + warmth
      expect(imgData.data[0]).toBeGreaterThan(150);
      // Alpha must remain 255
      expect(imgData.data[3]).toBe(255);
      expect(imgData.data[7]).toBe(255);
    });
  });
});
