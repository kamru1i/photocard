import { describe, expect, it } from "vitest";
import {
  clearCurveLUTCache,
  getCachedCurveLUT,
  getCurveLUTCacheSize,
  interpolateCurveToLUT,
  isCurveIdentity,
} from "../src/image/curves.ts";
import type { CurvePoint } from "../src/types/index.ts";

describe("Monotone Cubic Spline Curves", () => {
  it("should recognize identity diagonal curves", () => {
    expect(
      isCurveIdentity([
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ])
    ).toBe(true);

    expect(
      isCurveIdentity([
        { x: 0, y: 10 },
        { x: 255, y: 255 },
      ])
    ).toBe(false);
  });

  it("should generate a linear identity LUT from 2 default endpoints", () => {
    const defaultPoints: CurvePoint[] = [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ];
    const lut = interpolateCurveToLUT(defaultPoints);

    expect(lut.length).toBe(256);
    expect(lut[0]).toBe(0);
    expect(lut[128]).toBe(128);
    expect(lut[255]).toBe(255);
  });

  it("should evaluate an S-curve monotonically without erratic oscillations", () => {
    const sCurvePoints: CurvePoint[] = [
      { x: 0, y: 0 },
      { x: 64, y: 40 },
      { x: 192, y: 215 },
      { x: 255, y: 255 },
    ];
    const lut = interpolateCurveToLUT(sCurvePoints);

    expect(lut.length).toBe(256);
    expect(lut[0]).toBe(0);
    expect(lut[255]).toBe(255);

    // Monotonic or smooth: values should increase across curve
    expect(lut[64]).toBeLessThan(lut[128]);
    expect(lut[128]).toBeLessThan(lut[192]);

    // All values must be clamped to 0..255
    for (let i = 0; i < 256; i++) {
      expect(lut[i]).toBeGreaterThanOrEqual(0);
      expect(lut[i]).toBeLessThanOrEqual(255);
    }
  });

  it("should cache curve LUT for identical points", () => {
    const points: CurvePoint[] = [
      { x: 0, y: 0 },
      { x: 100, y: 150 },
      { x: 255, y: 255 },
    ];
    const lut1 = getCachedCurveLUT("red", points);
    const lut2 = getCachedCurveLUT("red", points);
    expect(lut1).toBe(lut2); // Same reference from cache
  });

  it("should bound curve LUT cache size to prevent unbounded growth", () => {
    clearCurveLUTCache();
    for (let i = 0; i < 160; i++) {
      const y = i % 256;
      getCachedCurveLUT("master", [
        { x: 0, y: 0 },
        { x: 128, y },
        { x: 255, y: 255 },
      ]);
    }
    expect(getCurveLUTCacheSize()).toBeLessThanOrEqual(128);
  });
});
