import { describe, expect, it } from "vitest";
import { renderDynamicFrame } from "../src/core/dynamic-frame-renderer.ts";
import { FRAME_STYLES } from "../src/config/frame-styles.ts";
import type { FrameStyleId } from "../src/types/index.ts";

// Mock Canvas 2D context for headless unit testing
function createMockContext() {
  const calls: string[] = [];
  return {
    calls,
    save: () => calls.push("save"),
    restore: () => calls.push("restore"),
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
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    lineCap: "",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  } as unknown as CanvasRenderingContext2D;
}

describe("Dynamic Frame Renderer", () => {
  const styles: FrameStyleId[] = ["clean", "double", "corner-accent", "premium", "offset"];

  it("should have all 5 required frame styles defined in FRAME_STYLES", () => {
    const ids = FRAME_STYLES.map((s) => s.id);
    expect(ids).toEqual(["clean", "double", "corner-accent", "premium", "offset"]);
  });

  styles.forEach((style) => {
    it(`should render "${style}" frame on square aspect ratio (2000x2000)`, () => {
      const ctx = createMockContext();
      expect(() => renderDynamicFrame(ctx, 2000, 2000, style)).not.toThrow();
      expect(ctx.save).toBeDefined();
    });

    it(`should render "${style}" frame on 4:3 landscape (4032x3024)`, () => {
      const ctx = createMockContext();
      expect(() => renderDynamicFrame(ctx, 4032, 3024, style)).not.toThrow();
    });

    it(`should render "${style}" frame on 9:16 portrait (1080x1920)`, () => {
      const ctx = createMockContext();
      expect(() => renderDynamicFrame(ctx, 1080, 1920, style)).not.toThrow();
    });

    it(`should render "${style}" frame on extreme panoramic (3840x1080)`, () => {
      const ctx = createMockContext();
      expect(() => renderDynamicFrame(ctx, 3840, 1080, style)).not.toThrow();
    });
  });
});
