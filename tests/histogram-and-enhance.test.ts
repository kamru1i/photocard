import { describe, expect, it } from "vitest";
import { computeAutoEnhanceAdjustments } from "../src/image/auto-enhance.ts";
import { computeHistogramFromImageData } from "../src/image/histogram.ts";

describe("Histogram & Auto-Enhance", () => {
  it("computes RGB & luminance histogram bins and ignores transparent pixels", () => {
    const raw = new Uint8ClampedArray([
      255, 0, 0, 255, // pure red
      0, 255, 0, 255, // pure green
      0, 0, 255, 255, // pure blue
      128, 128, 128, 255, // mid gray
      128, 128, 128, 255, // mid gray
      50, 50, 50, 0, // transparent (ignored)
    ]);
    const hist = computeHistogramFromImageData({ data: raw, width: 6, height: 1 } as ImageData);

    expect(hist.r[255]).toBe(1);
    expect(hist.g[255]).toBe(1);
    expect(hist.b[255]).toBe(1);
    expect(hist.r[128]).toBe(2);
    expect(hist.r[50]).toBe(0);
    expect(hist.luma[128]).toBe(2);
    expect(hist.maxVal).toBe(2);
  });

  it("lifts dark low-contrast photos safely within clamped enhancement bounds", () => {
    const pixels = new Uint8ClampedArray(100 * 4);
    for (let i = 0; i < 100; i++) {
      const v = 25 + (i % 35); // dark, compressed dynamic range [25..59]
      pixels[i * 4] = v;
      pixels[i * 4 + 1] = v;
      pixels[i * 4 + 2] = v;
      pixels[i * 4 + 3] = 255;
    }

    const adj = computeAutoEnhanceAdjustments({ data: pixels, width: 10, height: 10 } as ImageData);
    expect(adj.brightness).toBeGreaterThan(10);
    expect(adj.contrast).toBeGreaterThan(10);
    expect(adj.shadows).toBeGreaterThan(0);

    for (const value of Object.values(adj)) {
      expect(value).toBeGreaterThanOrEqual(-45);
      expect(value).toBeLessThanOrEqual(45);
    }
  });
});
