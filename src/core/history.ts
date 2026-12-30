import type {
  AppMode,
  AspectRatioPreset,
  CanvasFillMode,
  CurvesState,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
  TransformState,
} from "../types/index.ts";

export interface HistorySnapshot {
  mode: AppMode;
  aspectRatio: AspectRatioPreset;
  fillMode: CanvasFillMode;
  transform: TransformState;
  adjustments: PhotoAdjustments;
  curves: CurvesState;
  photocard: PhotoCardSettings;
  normalLogo: NormalLogoSettings;
}

export function cloneHistorySnapshot(s: HistorySnapshot): HistorySnapshot {
  return {
    mode: s.mode,
    aspectRatio: s.aspectRatio,
    fillMode: s.fillMode,
    transform: { ...s.transform },
    adjustments: { ...s.adjustments },
    curves: {
      master: s.curves.master.map((p) => ({ ...p })),
      red: s.curves.red.map((p) => ({ ...p })),
      green: s.curves.green.map((p) => ({ ...p })),
      blue: s.curves.blue.map((p) => ({ ...p })),
    },
    photocard: {
      ...s.photocard,
      shadow: { ...s.photocard.shadow },
      logoFreePos: s.photocard.logoFreePos ? { ...s.photocard.logoFreePos } : null,
      reviewFreePos: s.photocard.reviewFreePos ? { ...s.photocard.reviewFreePos } : null,
    },
    normalLogo: {
      ...s.normalLogo,
      shadow: { ...s.normalLogo.shadow },
      freePosition: s.normalLogo.freePosition ? { ...s.normalLogo.freePosition } : null,
    },
  };
}

function snapshotsEqual(a: HistorySnapshot, b: HistorySnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export interface HistoryManagerOptions {
  maxEntries?: number;
  coalesceMs?: number;
  onChange?: (canUndo: boolean, canRedo: boolean) => void;
}

export class HistoryManager {
  private stack: HistorySnapshot[] = [];
  private index = -1;
  private maxEntries: number;
  private coalesceMs: number;
  private lastCoalesceKey: string | null = null;
  private lastPushTime = 0;
  private onChange?: (canUndo: boolean, canRedo: boolean) => void;

  constructor(initialSnapshot: HistorySnapshot, options: HistoryManagerOptions = {}) {
    this.maxEntries = Math.max(5, options.maxEntries ?? 50);
    this.coalesceMs = options.coalesceMs ?? 350;
    this.onChange = options.onChange;
    this.clear(initialSnapshot);
  }

  public clear(initialSnapshot: HistorySnapshot): void {
    this.stack = [cloneHistorySnapshot(initialSnapshot)];
    this.index = 0;
    this.lastCoalesceKey = null;
    this.lastPushTime = 0;
    this.emitChange();
  }

  public push(snapshot: HistorySnapshot, coalesceKey?: string): void {
    const cloned = cloneHistorySnapshot(snapshot);
    const current = this.stack[this.index];
    if (current && snapshotsEqual(current, cloned)) {
      return;
    }

    const now = Date.now();
    const shouldCoalesce =
      Boolean(coalesceKey) &&
      coalesceKey === this.lastCoalesceKey &&
      now - this.lastPushTime <= this.coalesceMs &&
      this.index > 0;

    if (shouldCoalesce) {
      // Truncate any redo branch and replace the latest coalesced entry
      this.stack = this.stack.slice(0, this.index + 1);
      this.stack[this.index] = cloned;
      this.lastPushTime = now;
      this.emitChange();
      return;
    }

    // Discard any redo entries when recording a new action
    if (this.index < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.index + 1);
    }

    this.stack.push(cloned);
    if (this.stack.length > this.maxEntries) {
      const overflow = this.stack.length - this.maxEntries;
      this.stack.splice(0, overflow);
    }
    this.index = this.stack.length - 1;
    this.lastCoalesceKey = coalesceKey ?? null;
    this.lastPushTime = now;
    this.emitChange();
  }

  public undo(): HistorySnapshot | null {
    if (!this.canUndo()) return null;
    this.index -= 1;
    this.lastCoalesceKey = null;
    this.emitChange();
    return cloneHistorySnapshot(this.stack[this.index]);
  }

  public redo(): HistorySnapshot | null {
    if (!this.canRedo()) return null;
    this.index += 1;
    this.lastCoalesceKey = null;
    this.emitChange();
    return cloneHistorySnapshot(this.stack[this.index]);
  }

  public canUndo(): boolean {
    return this.index > 0;
  }

  public canRedo(): boolean {
    return this.index >= 0 && this.index < this.stack.length - 1;
  }

  public getSize(): number {
    return this.stack.length;
  }

  private emitChange(): void {
    this.onChange?.(this.canUndo(), this.canRedo());
  }
}
