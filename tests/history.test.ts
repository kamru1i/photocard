import { describe, expect, it, vi } from "vitest";
import {
  createDefaultCurves,
  createDefaultNormalLogoSettings,
  createDefaultPhotoCardSettings,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_TRANSFORM,
} from "../src/config/frame-styles.ts";
import { HistoryManager, type HistorySnapshot } from "../src/core/history.ts";

function makeSnapshot(brightness = 0): HistorySnapshot {
  return {
    mode: "photocard",
    aspectRatio: "original",
    fillMode: "cover",
    transform: { ...DEFAULT_TRANSFORM },
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness },
    curves: createDefaultCurves(),
    photocard: createDefaultPhotoCardSettings(),
    normalLogo: createDefaultNormalLogoSettings(),
  };
}

describe("Undo / Redo HistoryManager", () => {
  it("tracks push, undo, redo, and clears redo stack on new branch", () => {
    const history = new HistoryManager(makeSnapshot(0));
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);

    history.push(makeSnapshot(10));
    history.push(makeSnapshot(20));
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    const undo1 = history.undo();
    expect(undo1?.adjustments.brightness).toBe(10);
    expect(history.canRedo()).toBe(true);

    // Pushing a new change truncates the redo branch
    history.push(makeSnapshot(15));
    expect(history.canRedo()).toBe(false);
    expect(history.undo()?.adjustments.brightness).toBe(10);
    expect(history.redo()?.adjustments.brightness).toBe(15);
  });

  it("coalesces rapid updates sharing the same coalesceKey within window", () => {
    vi.useFakeTimers();
    try {
      const history = new HistoryManager(makeSnapshot(0), { coalesceMs: 350 });
      vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
      history.push(makeSnapshot(5), "adj-brightness");
      vi.setSystemTime(new Date("2026-01-01T00:00:00.120Z"));
      history.push(makeSnapshot(12), "adj-brightness");
      vi.setSystemTime(new Date("2026-01-01T00:00:00.240Z"));
      history.push(makeSnapshot(25), "adj-brightness");

      // All rapid drags should collapse into 1 history step on top of initial state
      expect(history.getSize()).toBe(2);
      expect(history.undo()?.adjustments.brightness).toBe(0);
      expect(history.redo()?.adjustments.brightness).toBe(25);
    } finally {
      vi.useRealTimers();
    }
  });

  it("caps history length to maxEntries", () => {
    const history = new HistoryManager(makeSnapshot(0), { maxEntries: 6 });
    for (let i = 1; i <= 15; i++) {
      history.push(makeSnapshot(i));
    }
    expect(history.getSize()).toBe(6);
  });
});
