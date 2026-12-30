import type { CurveChannel, CurvesState, HistogramData } from "../types/index.ts";
import { createDefaultCurves } from "../config/frame-styles.ts";
import { interpolateCurveToLUT } from "../image/curves.ts";

export interface CurvesPanelOptions {
  containerElement: HTMLElement;
  initialCurves: CurvesState;
  onCurvesChange: (curves: CurvesState, coalesceKey?: string) => void;
}

export class CurvesPanel {
  private container: HTMLElement;
  private curves: CurvesState;
  private histogram: HistogramData | null = null;
  private activeChannel: CurveChannel = "master";
  private onCurvesChange: (curves: CurvesState, coalesceKey?: string) => void;
  private abortController = new AbortController();

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private activePointIndex: number | null = null;
  private isDragging = false;

  private readonly graphSize = 240;

  constructor(options: CurvesPanelOptions) {
    this.container = options.containerElement;
    this.curves = this.cloneCurves(options.initialCurves);
    this.onCurvesChange = options.onCurvesChange;

    this.render();
    this.bindEvents();
    this.drawGraph();
  }

  private cloneCurves(source: CurvesState): CurvesState {
    return {
      master: source.master.map((p) => ({ ...p })),
      red: source.red.map((p) => ({ ...p })),
      green: source.green.map((p) => ({ ...p })),
      blue: source.blue.map((p) => ({ ...p })),
    };
  }

  private emitChange(coalesceKey?: string): void {
    this.onCurvesChange(this.cloneCurves(this.curves), coalesceKey);
  }

  public destroy(): void {
    this.abortController.abort();
  }

  public setHistogram(data: HistogramData | null): void {
    this.histogram = data;
    this.drawGraph();
  }

  public refreshTheme(): void {
    this.drawGraph();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="control-section curves-section">
        <div class="section-title">
          <span>RGB Tone Curves</span>
          <button type="button" class="btn-text-sm" id="btn-reset-active-curve" title="Reset Current Channel Curve">Reset Channel</button>
        </div>

        <div class="curve-tabs" role="tablist" aria-label="Color Channel Selector">
          <button type="button" role="tab" aria-selected="true" class="curve-tab active" data-channel="master" id="tab-master">RGB</button>
          <button type="button" role="tab" aria-selected="false" class="curve-tab" data-channel="red" id="tab-red">Red</button>
          <button type="button" role="tab" aria-selected="false" class="curve-tab" data-channel="green" id="tab-green">Green</button>
          <button type="button" role="tab" aria-selected="false" class="curve-tab" data-channel="blue" id="tab-blue">Blue</button>
        </div>

        <div class="curve-canvas-wrapper">
          <canvas
            id="curve-canvas"
            class="curve-canvas"
            width="${this.graphSize}"
            height="${this.graphSize}"
            tabindex="0"
            aria-label="Tone Curve Graph with live RGB histogram. Click to add points, drag to modify, double-click or press Delete to remove."
          ></canvas>
        </div>

        <div class="histogram-legend">
          <span class="hist-dot luma"></span><span>Luma</span>
          <span class="hist-dot red"></span><span>R</span>
          <span class="hist-dot green"></span><span>G</span>
          <span class="hist-dot blue"></span><span>B</span>
          <span class="hist-hint">Live Histogram</span>
        </div>

        <div class="curve-footer">
          <span class="control-hint">Click to add • Dbl-click / Del to remove</span>
          <button type="button" class="btn-text-sm" id="btn-reset-all-curves" title="Reset all curve channels">Reset All</button>
        </div>
      </div>
    `;

    this.canvas = this.container.querySelector("#curve-canvas") as HTMLCanvasElement;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Failed to initialize 2D context for curve editor canvas.");
    }
    this.ctx = ctx;
  }

  private bindEvents(): void {
    this.abortController.abort();
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.container.querySelectorAll(".curve-tab").forEach((tab) => {
      tab.addEventListener(
        "click",
        () => {
          const channel = tab.getAttribute("data-channel") as CurveChannel;
          this.selectChannel(channel);
        },
        { signal }
      );
    });

    this.container.querySelector("#btn-reset-active-curve")?.addEventListener(
      "click",
      () => this.resetActiveChannel(),
      { signal }
    );

    this.container.querySelector("#btn-reset-all-curves")?.addEventListener(
      "click",
      () => this.resetAllCurves(),
      { signal }
    );

    this.canvas.addEventListener("pointerdown", this.handlePointerDown, { signal });
    this.canvas.addEventListener("pointermove", this.handlePointerMove, { signal });
    this.canvas.addEventListener("pointerup", this.handlePointerUp, { signal });
    this.canvas.addEventListener("pointercancel", this.handlePointerUp, { signal });
    this.canvas.addEventListener("dblclick", this.handleDoubleClick, { signal });

    this.canvas.addEventListener(
      "keydown",
      (e: KeyboardEvent) => {
        if (this.activePointIndex === null) return;
        const pts = this.curves[this.activeChannel];
        const p = pts[this.activePointIndex];

        if (
          (e.key === "Delete" || e.key === "Backspace") &&
          this.activePointIndex > 0 &&
          this.activePointIndex < pts.length - 1
        ) {
          e.preventDefault();
          pts.splice(this.activePointIndex, 1);
          this.activePointIndex = null;
          this.drawGraph();
          this.emitChange();
          return;
        }

        let changed = false;
        if (e.key === "ArrowUp") {
          p.y = Math.min(255, p.y + 2);
          changed = true;
        } else if (e.key === "ArrowDown") {
          p.y = Math.max(0, p.y - 2);
          changed = true;
        } else if (e.key === "ArrowLeft" && this.activePointIndex > 0) {
          const minX = pts[this.activePointIndex - 1].x + 1;
          p.x = Math.max(minX, p.x - 2);
          changed = true;
        } else if (e.key === "ArrowRight" && this.activePointIndex < pts.length - 1) {
          const maxX = pts[this.activePointIndex + 1].x - 1;
          p.x = Math.min(maxX, p.x + 2);
          changed = true;
        }

        if (changed) {
          e.preventDefault();
          this.drawGraph();
          this.emitChange(`curve-key-${this.activeChannel}`);
        }
      },
      { signal }
    );
  }

  public selectChannel(channel: CurveChannel): void {
    this.activeChannel = channel;
    this.activePointIndex = null;

    this.container.querySelectorAll(".curve-tab").forEach((t) => {
      const isTarget = t.getAttribute("data-channel") === channel;
      t.classList.toggle("active", isTarget);
      t.setAttribute("aria-selected", isTarget ? "true" : "false");
    });

    this.drawGraph();
  }

  public resetActiveChannel(): void {
    this.curves[this.activeChannel] = [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ];
    this.activePointIndex = null;
    this.drawGraph();
    this.emitChange();
  }

  public resetAllCurves(): void {
    this.curves = createDefaultCurves();
    this.activePointIndex = null;
    this.drawGraph();
    this.emitChange();
  }

  public setCurves(curves: CurvesState): void {
    this.curves = this.cloneCurves(curves);
    this.activePointIndex = null;
    this.drawGraph();
  }

  private getCanvasPointerCoords(clientX: number, clientY: number): { cx: number; cy: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      cx: (clientX - rect.left) * (this.graphSize / rect.width),
      cy: (clientY - rect.top) * (this.graphSize / rect.height),
    };
  }

  private valToCanvas(x: number, y: number): { cx: number; cy: number } {
    const pad = 10;
    const w = this.graphSize - pad * 2;
    const h = this.graphSize - pad * 2;
    return {
      cx: pad + (x / 255) * w,
      cy: pad + ((255 - y) / 255) * h,
    };
  }

  private canvasToVal(cx: number, cy: number): { x: number; y: number } {
    const pad = 10;
    const w = this.graphSize - pad * 2;
    const h = this.graphSize - pad * 2;
    return {
      x: Math.min(Math.max(Math.round(((cx - pad) / w) * 255), 0), 255),
      y: Math.min(Math.max(Math.round(((h - (cy - pad)) / h) * 255), 0), 255),
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const coords = this.getCanvasPointerCoords(e.clientX, e.clientY);
    if (!coords) return;
    const { cx, cy } = coords;

    const pts = this.curves[this.activeChannel];
    const hitRadius = 14;

    let foundIndex: number | null = null;
    for (let i = 0; i < pts.length; i++) {
      const pos = this.valToCanvas(pts[i].x, pts[i].y);
      if (Math.hypot(cx - pos.cx, cy - pos.cy) <= hitRadius) {
        foundIndex = i;
        break;
      }
    }

    if (foundIndex !== null) {
      this.activePointIndex = foundIndex;
      this.isDragging = true;
      this.canvas.setPointerCapture(e.pointerId);
    } else {
      const val = this.canvasToVal(cx, cy);
      const tooClose = pts.some((p) => Math.abs(p.x - val.x) < 8);
      if (!tooClose && pts.length < 8) {
        pts.push(val);
        pts.sort((a, b) => a.x - b.x);
        this.activePointIndex = pts.findIndex((p) => p.x === val.x && p.y === val.y);
        this.isDragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        this.emitChange();
      }
    }

    this.drawGraph();
    e.preventDefault();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDragging || this.activePointIndex === null) return;
    const coords = this.getCanvasPointerCoords(e.clientX, e.clientY);
    if (!coords) return;
    const val = this.canvasToVal(coords.cx, coords.cy);

    const pts = this.curves[this.activeChannel];
    const idx = this.activePointIndex;

    if (idx === 0 || idx === pts.length - 1) {
      pts[idx].y = val.y;
    } else {
      const minX = pts[idx - 1].x + 3;
      const maxX = pts[idx + 1].x - 3;
      pts[idx].x = Math.min(Math.max(val.x, minX), maxX);
      pts[idx].y = val.y;
    }

    this.drawGraph();
    this.emitChange(`curve-drag-${this.activeChannel}`);
    e.preventDefault();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.isDragging) {
      this.isDragging = false;
      try {
        if (this.canvas.hasPointerCapture(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
  };

  private handleDoubleClick = (e: MouseEvent): void => {
    const coords = this.getCanvasPointerCoords(e.clientX, e.clientY);
    if (!coords) return;
    const { cx, cy } = coords;
    const pts = this.curves[this.activeChannel];
    const hitRadius = 14;

    for (let i = 1; i < pts.length - 1; i++) {
      const pos = this.valToCanvas(pts[i].x, pts[i].y);
      if (Math.hypot(cx - pos.cx, cy - pos.cy) <= hitRadius) {
        pts.splice(i, 1);
        this.activePointIndex = null;
        this.drawGraph();
        this.emitChange();
        break;
      }
    }
  };

  private drawHistogramChannel(
    bins: Uint32Array,
    maxVal: number,
    fillStyle: string,
    pad: number,
    w: number,
    h: number
  ): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pad, pad + h);
    for (let i = 0; i < 256; i++) {
      const norm = Math.min(1, bins[i] / maxVal);
      const x = pad + (i / 255) * w;
      const y = pad + h - norm * h * 0.92;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(pad + w, pad + h);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }

  private drawGraph(): void {
    const ctx = this.ctx;
    const size = this.graphSize;
    const pad = 10;
    const w = size - pad * 2;
    const h = size - pad * 2;

    const isLight =
      typeof document !== "undefined" && document.documentElement.dataset.theme === "light";

    ctx.clearRect(0, 0, size, size);

    // Theme-aware background
    ctx.fillStyle = isLight ? "#f1f5f9" : "#090d16";
    ctx.fillRect(0, 0, size, size);

    // Live translucent RGB + Luminance histogram behind grid & spline
    if (this.histogram && this.histogram.maxVal > 0) {
      const maxVal = this.histogram.maxVal;
      ctx.save();
      this.drawHistogramChannel(
        this.histogram.luma,
        maxVal,
        isLight ? "rgba(100, 116, 139, 0.22)" : "rgba(226, 232, 240, 0.14)",
        pad,
        w,
        h
      );
      if (this.activeChannel === "master" || this.activeChannel === "red") {
        this.drawHistogramChannel(
          this.histogram.r,
          maxVal,
          this.activeChannel === "red" ? "rgba(239, 68, 68, 0.35)" : "rgba(239, 68, 68, 0.18)",
          pad,
          w,
          h
        );
      }
      if (this.activeChannel === "master" || this.activeChannel === "green") {
        this.drawHistogramChannel(
          this.histogram.g,
          maxVal,
          this.activeChannel === "green" ? "rgba(16, 185, 129, 0.35)" : "rgba(16, 185, 129, 0.18)",
          pad,
          w,
          h
        );
      }
      if (this.activeChannel === "master" || this.activeChannel === "blue") {
        this.drawHistogramChannel(
          this.histogram.b,
          maxVal,
          this.activeChannel === "blue" ? "rgba(59, 130, 246, 0.35)" : "rgba(59, 130, 246, 0.18)",
          pad,
          w,
          h
        );
      }
      ctx.restore();
    }

    // Subtle grid lines (25%, 50%, 75%)
    ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.10)" : "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const gx = pad + (i / 4) * w;
      const gy = pad + (i / 4) * h;

      ctx.beginPath();
      ctx.moveTo(gx, pad);
      ctx.lineTo(gx, pad + h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(pad + w, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.18)" : "rgba(255, 255, 255, 0.16)";
    ctx.strokeRect(pad, pad, w, h);

    // Neutral diagonal reference line
    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.28)" : "rgba(255, 255, 255, 0.25)";
    ctx.moveTo(pad, pad + h);
    ctx.lineTo(pad + w, pad);
    ctx.stroke();
    ctx.setLineDash([]);

    const channelColors: Record<CurveChannel, string> = {
      master: isLight ? "#0284c7" : "#38bdf8",
      red: "#ef4444",
      green: "#10b981",
      blue: "#3b82f6",
    };
    const activeColor = channelColors[this.activeChannel];

    const pts = this.curves[this.activeChannel];
    const lut = interpolateCurveToLUT(pts);

    ctx.beginPath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = activeColor;
    for (let x = 0; x < 256; x++) {
      const { cx, cy } = this.valToCanvas(x, lut[x]);
      if (x === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();

    pts.forEach((p, idx) => {
      const { cx, cy } = this.valToCanvas(p.x, p.y);
      const isActive = idx === this.activePointIndex;

      ctx.beginPath();
      ctx.arc(cx, cy, isActive ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? "#ffffff" : activeColor;
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = isLight ? "#0f172a" : "#000000";
      ctx.stroke();
    });
  }
}
