import { describe, expect, it } from "vitest";
import { applyToneAdjustmentsToImageData, getToneTables } from "../src/core/lut.ts";
import { DEFAULT_ADJUSTMENTS } from "../src/config/frames.ts";

describe("LUT and Tone Mapping Pipeline", () => {
  it("generates an identity mapping for default adjustments", () => {
    const tables = getToneTables(DEFAULT_ADJUSTMENTS);
    expect(tables.hasAdjustments).toBe(false);

    // Verify all 256 values are mapped 1:1
    for (let i = 0; i < 256; i++) {
      expect(tables.toneLUT[i]).toBe(i);
    }
  });

  it("caches tables for identical inputs", () => {
    const adj = { ...DEFAULT_ADJUSTMENTS, brightness: 25 };
    const tables1 = getToneTables(adj);
    const tables2 = getToneTables(adj);
    expect(tables1).toBe(tables2); // Strict reference equality
  });

  it("increases values when brightness is positive", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, brightness: 30 });
    expect(tables.hasAdjustments).toBe(true);
    // Midpoint should be noticeably brighter
    expect(tables.toneLUT[128]).toBeGreaterThan(128);
  });

  it("decreases values when brightness is negative", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, brightness: -30 });
    expect(tables.toneLUT[128]).toBeLessThan(128);
  });

  it("steepens tone curve when contrast is positive", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, contrast: 50 });
    // In higher contrast, dark values become darker, bright values become brighter
    expect(tables.toneLUT[64]).toBeLessThan(64);
    expect(tables.toneLUT[192]).toBeGreaterThan(192);
  });

  it("shadows slider lifts darks without blowing out highlights", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, shadows: 50 });
    // Deep black should stay relatively dark or grounded
    expect(tables.toneLUT[0]).toBeLessThanOrEqual(50);
    // Dark tone should be lifted
    expect(tables.toneLUT[60]).toBeGreaterThan(60);
    // Upper highlight should be largely unaffected
    expect(tables.toneLUT[240]).toBeCloseTo(240, -1);
  });

  it("highlights slider adjusts upper range without affecting deep shadows", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, highlights: -50 });
    // Low shadows should be unaffected
    expect(tables.toneLUT[30]).toBe(30);
    // Bright values should be pulled down
    expect(tables.toneLUT[220]).toBeLessThan(220);
  });

  it("midtones slider affects midpoint most strongly", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, midtones: 50 });
    const shiftLow = tables.toneLUT[30] - 30;
    const shiftMid = tables.toneLUT[128] - 128;
    const shiftHigh = tables.toneLUT[230] - 230;

    expect(shiftMid).toBeGreaterThan(shiftLow);
    expect(shiftMid).toBeGreaterThan(shiftHigh);
  });

  it("calculates warmth and tint offsets correctly", () => {
    const warmTables = getToneTables({ ...DEFAULT_ADJUSTMENTS, warmth: 50 });
    expect(warmTables.warmthR).toBeGreaterThan(0);
    expect(warmTables.warmthB).toBeLessThan(0);

    const tintTables = getToneTables({ ...DEFAULT_ADJUSTMENTS, tint: 50 });
    expect(tintTables.tintG).toBeLessThan(0); // Magenta shift reduces green
  });

  it("applies tone adjustments correctly to ImageData", () => {
    const tables = getToneTables({ ...DEFAULT_ADJUSTMENTS, brightness: 20 });
    // Create a mock 2x2 ImageData
    const rawData = new Uint8ClampedArray([
      100, 100, 100, 255,
      150, 150, 150, 255,
      200, 200, 200, 255,
      50,  50,  50,  255,
    ]);
    const imgData = { data: rawData, width: 2, height: 2, colorSpace: "srgb" } as ImageData;

    applyToneAdjustmentsToImageData(imgData, tables);

    // Alpha channel must be preserved
    expect(imgData.data[3]).toBe(255);
    expect(imgData.data[7]).toBe(255);
    // Brightness must increase R, G, B
    expect(imgData.data[0]).toBeGreaterThan(100);
    expect(imgData.data[1]).toBeGreaterThan(100);
    expect(imgData.data[2]).toBeGreaterThan(100);
  });
});
