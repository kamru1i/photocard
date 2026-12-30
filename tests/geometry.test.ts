import { describe, expect, it } from "vitest";
import {
  calculatePhotoGeometry,
  calculatePreviewBackingDimensions,
  clamp,
  screenDeltaToOutputDelta,
} from "../src/core/geometry.ts";

describe("Universal Photo Geometry Engine", () => {
  it("clamps values correctly", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });

  describe("Photo Defines Output Dimensions Rule", () => {
    it("guarantees output dimensions equal original photo dimensions", () => {
      // Example 1: 4032x3024
      const geo1 = calculatePhotoGeometry(4032, 3024, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geo1.outputWidth).toBe(4032);
      expect(geo1.outputHeight).toBe(3024);
      expect(geo1.drawX).toBe(0);
      expect(geo1.drawY).toBe(0);

      // Example 2: 2160x3840
      const geo2 = calculatePhotoGeometry(2160, 3840, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geo2.outputWidth).toBe(2160);
      expect(geo2.outputHeight).toBe(3840);
      expect(geo2.drawX).toBe(0);
      expect(geo2.drawY).toBe(0);

      // Example 3: 5000x5000
      const geo3 = calculatePhotoGeometry(5000, 5000, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geo3.outputWidth).toBe(5000);
      expect(geo3.outputHeight).toBe(5000);
    });

    it("allows panning only when zoomed in, preventing empty margins", () => {
      const geoAtZoom1 = calculatePhotoGeometry(4000, 3000, { zoom: 1.0, panX: 500, panY: 500 });
      // When zoom is 1.0, max allowable pan is 0
      expect(geoAtZoom1.maxPanX).toBe(0);
      expect(geoAtZoom1.maxPanY).toBe(0);
      expect(geoAtZoom1.clampedPanX).toBe(0);
      expect(geoAtZoom1.clampedPanY).toBe(0);
      expect(geoAtZoom1.drawX).toBe(0);
      expect(geoAtZoom1.drawY).toBe(0);

      // When zoomed to 2.0x, rendered size is 8000x6000. Allowable pan is (8000 - 4000)/2 = 2000
      const geoAtZoom2 = calculatePhotoGeometry(4000, 3000, { zoom: 2.0, panX: 500, panY: -300 });
      expect(geoAtZoom2.maxPanX).toBe(2000);
      expect(geoAtZoom2.maxPanY).toBe(1500);
      expect(geoAtZoom2.clampedPanX).toBe(500);
      expect(geoAtZoom2.clampedPanY).toBe(-300);

      // Overshooting pan is clamped safely
      const geoOvershoot = calculatePhotoGeometry(4000, 3000, { zoom: 2.0, panX: 99999, panY: -99999 });
      expect(geoOvershoot.clampedPanX).toBe(2000);
      expect(geoOvershoot.clampedPanY).toBe(-1500);
      // Photo boundary never exposes empty canvas
      expect(geoOvershoot.drawX).toBe(0);
      expect(geoOvershoot.drawX + geoOvershoot.renderedWidth).toBeGreaterThanOrEqual(4000);
    });
  });

  describe("Screen Delta to Output Delta Conversion", () => {
    it("converts screen movement proportionally to photo dimensions", () => {
      // Preview displayed at 600px wide, photo is 3000px wide (5x ratio)
      const { deltaOutputX, deltaOutputY } = screenDeltaToOutputDelta(10, 20, 600, 400, 3000, 2000);
      expect(deltaOutputX).toBe(50);
      expect(deltaOutputY).toBe(100);
    });
  });

  describe("Preview Backing Dimensions", () => {
    it("preserves aspect ratio within container limits", () => {
      // 4:3 landscape (4000x3000) in 800x600 container
      const dims = calculatePreviewBackingDimensions(4000, 3000, 800, 600, 1);
      expect(dims.displayWidth).toBe(800);
      expect(dims.displayHeight).toBe(600);
      expect(dims.width / dims.height).toBeCloseTo(4 / 3);

      // 9:16 portrait (1080x1920) in 1000x800 container
      const dimsP = calculatePreviewBackingDimensions(1080, 1920, 1000, 800, 1);
      expect(dimsP.displayHeight).toBe(800);
      expect(dimsP.displayWidth).toBe(Math.round(800 * (1080 / 1920)));
    });
  });

  describe("Social Media Aspect Ratio Presets & Blur-Fill Mode", () => {
    it("crops landscape photo to 1:1, 4:5, and 9:16 in cover mode without upscaling", () => {
      const square = calculatePhotoGeometry(2000, 1000, { zoom: 1, panX: 0, panY: 0 }, "1:1", "cover");
      expect(square.outputWidth).toBe(1000);
      expect(square.outputHeight).toBe(1000);
      expect(square.maxPanX).toBeCloseTo(500);
      expect(square.maxPanY).toBe(0);

      const portrait = calculatePhotoGeometry(2000, 1000, { zoom: 1, panX: 0, panY: 0 }, "4:5", "cover");
      expect(portrait.outputWidth / portrait.outputHeight).toBeCloseTo(4 / 5, 2);
      expect(portrait.outputHeight).toBe(1000);

      const story = calculatePhotoGeometry(1920, 1080, { zoom: 1, panX: 0, panY: 0 }, "9:16", "cover");
      expect(story.outputWidth / story.outputHeight).toBeCloseTo(9 / 16, 2);
      expect(story.outputHeight).toBe(1080);

      const wide = calculatePhotoGeometry(1000, 1000, { zoom: 1, panX: 0, panY: 0 }, "16:9", "cover");
      expect(wide.outputWidth / wide.outputHeight).toBeCloseTo(16 / 9, 2);
      expect(wide.outputWidth).toBe(1000);
    });

    it("contains full photo and computes cover backdrop bounds in blur-fill mode", () => {
      const geo = calculatePhotoGeometry(2000, 1000, { zoom: 1, panX: 0, panY: 0 }, "1:1", "blur-fill");
      expect(geo.fillMode).toBe("blur-fill");
      expect(geo.outputWidth).toBe(2000);
      expect(geo.outputHeight).toBe(2000);
      expect(geo.renderedWidth).toBe(2000);
      expect(geo.renderedHeight).toBe(1000);
      expect(geo.drawY).toBe(500);
      expect(geo.coverWidth).toBe(4000);
      expect(geo.coverHeight).toBe(2000);
    });
  });
});
