import { describe, expect, it } from "vitest";
import {
  calculateCoverGeometry,
  calculatePreviewBackingDimensions,
  clamp,
  screenDeltaToFrameDelta,
} from "../src/core/geometry.ts";

describe("Universal Geometry Engine", () => {
  it("clamps values correctly within bounds", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    // inverted bounds handling
    expect(clamp(5, 10, 0)).toBe(5);
  });

  describe("Cover Scale & Universal Aspect Ratio Handling", () => {
    it("handles square frame with square image (1:1 with 1:1)", () => {
      const geo = calculateCoverGeometry(1080, 1080, 2000, 2000, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geo.baseScale).toBeCloseTo(1080 / 2000);
      expect(geo.renderedWidth).toBe(1080);
      expect(geo.renderedHeight).toBe(1080);
      expect(geo.maxPanX).toBe(0);
      expect(geo.maxPanY).toBe(0);
      expect(geo.drawX).toBe(0);
      expect(geo.drawY).toBe(0);
    });

    it("handles square frame with wide landscape image (1:1 frame with 16:9 image)", () => {
      // 1080x1080 frame with 1920x1080 image
      const geo = calculateCoverGeometry(1080, 1080, 1920, 1080, { zoom: 1.0, panX: 0, panY: 0 });
      // scale must be based on height: 1080 / 1080 = 1.0
      expect(geo.baseScale).toBe(1.0);
      expect(geo.renderedHeight).toBe(1080);
      expect(geo.renderedWidth).toBe(1920);
      // Extra horizontal overflow: (1920 - 1080) / 2 = 420
      expect(geo.maxPanX).toBe(420);
      expect(geo.maxPanY).toBe(0);
      // Centered: drawX = -420
      expect(geo.drawX).toBe(-420);
      expect(geo.drawY).toBe(0);
    });

    it("handles square frame with tall portrait image (1:1 frame with 9:16 image)", () => {
      // 1080x1080 frame with 1080x1920 image
      const geo = calculateCoverGeometry(1080, 1080, 1080, 1920, { zoom: 1.0, panX: 0, panY: 0 });
      // scale must be based on width: 1080 / 1080 = 1.0
      expect(geo.baseScale).toBe(1.0);
      expect(geo.renderedWidth).toBe(1080);
      expect(geo.renderedHeight).toBe(1920);
      expect(geo.maxPanX).toBe(0);
      expect(geo.maxPanY).toBe(420);
      expect(geo.drawX).toBe(0);
      expect(geo.drawY).toBe(-420);
    });

    it("handles portrait frame with landscape image (1080x1350 with 1920x1080)", () => {
      const geo = calculateCoverGeometry(1080, 1350, 1920, 1080, { zoom: 1.0, panX: 0, panY: 0 });
      // scaleX = 1080 / 1920 = 0.5625
      // scaleY = 1350 / 1080 = 1.25
      // baseScale = max(0.5625, 1.25) = 1.25
      expect(geo.baseScale).toBe(1.25);
      expect(geo.renderedHeight).toBe(1350);
      expect(geo.renderedWidth).toBe(1920 * 1.25); // 2400
      expect(geo.maxPanX).toBe((2400 - 1080) / 2); // 660
      expect(geo.maxPanY).toBe(0);
    });

    it("handles extreme aspect ratios without error (ultra-wide panorama 5000x500)", () => {
      const geo = calculateCoverGeometry(1080, 1080, 5000, 500, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geo.baseScale).toBe(1080 / 500); // 2.16
      expect(geo.renderedHeight).toBe(1080);
      expect(geo.renderedWidth).toBe(5000 * 2.16);
      expect(geo.drawY).toBe(0);
      expect(geo.maxPanX).toBeGreaterThan(0);
    });

    it("handles extreme tall image (500x5000 with 1080x1080 frame)", () => {
      const geo = calculateCoverGeometry(1080, 1080, 500, 5000, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geo.baseScale).toBe(1080 / 500); // 2.16
      expect(geo.renderedWidth).toBe(1080);
      expect(geo.renderedHeight).toBe(5000 * 2.16);
      expect(geo.drawX).toBe(0);
      expect(geo.maxPanY).toBeGreaterThan(0);
    });

    it("safely recovers from zero or non-finite inputs", () => {
      const geo = calculateCoverGeometry(0, -100, NaN, Infinity, { zoom: -5, panX: NaN, panY: Infinity });
      expect(geo.baseScale).toBeGreaterThan(0);
      expect(geo.zoom).toBe(1.0);
      expect(Number.isFinite(geo.clampedPanX)).toBe(true);
      expect(Number.isFinite(geo.clampedPanY)).toBe(true);
    });
  });

  describe("Pan Constraints and Viewport Enclosure", () => {
    it("clamps pan so frame is never exposed", () => {
      const Fw = 1080;
      const Fh = 1080;
      const Iw = 1920;
      const Ih = 1080;
      // maxPanX is 420
      const geoOvershoot = calculateCoverGeometry(Fw, Fh, Iw, Ih, {
        zoom: 1.0,
        panX: 9999, // User dragged way too far right
        panY: 9999,
      });

      expect(geoOvershoot.clampedPanX).toBe(420);
      expect(geoOvershoot.clampedPanY).toBe(0);
      // drawX at max pan must be exactly 0 (left edge aligned with frame left edge)
      expect(geoOvershoot.drawX).toBe(0);
      // Right edge of image: drawX + renderedWidth = 0 + 1920 >= 1080
      expect(geoOvershoot.drawX + geoOvershoot.renderedWidth).toBeGreaterThanOrEqual(Fw);

      const geoUndershoot = calculateCoverGeometry(Fw, Fh, Iw, Ih, {
        zoom: 1.0,
        panX: -9999, // User dragged way too far left
        panY: -9999,
      });

      expect(geoUndershoot.clampedPanX).toBe(-420);
      // Right edge of image aligns with frame right edge
      expect(geoUndershoot.drawX + geoUndershoot.renderedWidth).toBe(Fw);
      expect(geoUndershoot.drawX).toBeLessThanOrEqual(0);
    });

    it("increases allowable pan proportionally with zoom", () => {
      const Fw = 1080;
      const Fh = 1080;
      const Iw = 1080;
      const Ih = 1080;

      const geoZoom1 = calculateCoverGeometry(Fw, Fh, Iw, Ih, { zoom: 1.0, panX: 0, panY: 0 });
      expect(geoZoom1.maxPanX).toBe(0);
      expect(geoZoom1.maxPanY).toBe(0);

      const geoZoom2 = calculateCoverGeometry(Fw, Fh, Iw, Ih, { zoom: 2.0, panX: 0, panY: 0 });
      // At 2x zoom: rendered size is 2160x2160. maxPan = (2160 - 1080) / 2 = 540
      expect(geoZoom2.maxPanX).toBe(540);
      expect(geoZoom2.maxPanY).toBe(540);
    });
  });

  describe("Screen Delta to Frame Delta Conversion", () => {
    it("converts screen movement to frame movement 1:1 visually", () => {
      // If preview is displayed at 540px wide and native frame is 1080px wide (2x ratio):
      // Dragging 10 CSS pixels on screen should move the photo 20 native frame units
      const { deltaFrameX, deltaFrameY } = screenDeltaToFrameDelta(10, 15, 540, 540, 1080, 1080);
      expect(deltaFrameX).toBe(20);
      expect(deltaFrameY).toBe(30);
    });
  });

  describe("Preview Backing Dimensions", () => {
    it("preserves aspect ratio within container limits", () => {
      // 1080x1080 square in 800x600 container -> constrained by height to 600x600
      const dims = calculatePreviewBackingDimensions(1080, 1080, 800, 600, 1);
      expect(dims.displayWidth).toBe(600);
      expect(dims.displayHeight).toBe(600);
      expect(dims.width / dims.height).toBeCloseTo(1.0);
    });

    it("preserves 4:5 portrait aspect ratio in wide container", () => {
      // 1080x1350 in 1000x800 container -> height is 800, width = 800 * (1080/1350) = 640
      const dims = calculatePreviewBackingDimensions(1080, 1350, 1000, 800, 1);
      expect(dims.displayHeight).toBe(800);
      expect(dims.displayWidth).toBe(640);
    });
  });
});
