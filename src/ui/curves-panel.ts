import type { CurveChannel, CurvesState } from "../types/index.ts";
import { createDefaultCurves } from "../config/assets.ts";
import { interpolateCurveToLUT } from "../image/curves.ts";

export interface CurvesPanelOptions {
  containerElement: HTMLElement;
  initialCurves: CurvesState;
  onCurvesChange: (curves: CurvesState) => void;
}

export class CurvesPanel {
  private container: HTMLElement;
  private curves: CurvesState;
  private activeChannel: CurveChannel = "master";
  private onCurvesChange: (curves: CurvesState) => void;

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private activePointIndex: number | null = null;
  private isDragging = false;

  private readonly graphSize = 220; // 220x220 square graph

  constructor(options: CurvesPanelOptions) {
    this.container = options.containerElement;
    this.curves = {
      master: options.initialCurves.master.map((p) => ({ ...p })),
      red: options.initialCurves.red.map((p) => ({ ...p })),
      green: options.initialCurves.green.map((p) => ({ ...p })),
      blue: options.initialCurves.blue.map((p) => ({ ...p })),
    };
    this.onCurvesChange = options.onCurvesChange;

    this.render();
    this.bindEvents();
    this.drawGraph();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="control-section curves-section">
        <div class="section-title">
          <span>RGB Tone Curves</span>
          <button type="button" class="btn-text-sm" id="btn-reset-active-curve" title="Reset Current Channel Curve">Reset Channel</button>
        </div>

        <!-- Channel Selector Tabs -->
        <div class="curve-tabs" role="tablist" aria-label="Color Channel Selector">
          <button type="button" role="tab" class="curve-tab active" data-channel="master" id="tab-master">RGB</button>
          <button type="button" role="tab" class="curve-tab" data-channel="red" id="tab-red">Red</button>
          <button type="button" role="tab" class="curve-tab" data-channel="green" id="tab-green">Green</button>
          <button type="button" role="tab" class="curve-tab" data-channel="blue" id="tab-blue">Blue</button>
        </div>

        <!-- Curve Canvas Container -->
        <div class="curve-canvas-wrapper">
          <canvas 
            id="curve-canvas" 
            class="curve-canvas" 
            width="${this.graphSize}" 
            height="${this.graphSize}"
            tabindex="0"
            aria-label="Tone Curve Graph. Click to add points, drag to modify, double-click to remove."
          ></canvas>
        </div>

        <div class="curve-footer">
          <span class="control-hint">Click line to add point • Double click point to remove</span>
          <button type="button" class="btn-text-sm" id="btn-reset-all-curves" title="Reset all curve channels">Reset All Curves</button>
        </div>
      </div>
    `;

    this.canvas = this.container.querySelector("#curve-canvas") as HTMLCanvasElement;
    this.ctx = this.canvas.getContext("2d")!;
  }

  private bindEvents(): void {
    // Channel switcher tabs
    const tabs = this.container.querySelectorAll(".curve-tab");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const channel = tab.getAttribute("data-channel") as CurveChannel;
        this.selectChannel(channel);
      });
    });

    // Reset buttons
    this.container.querySelector("#btn-reset-active-curve")?.addEventListener("click", () => {
      this.resetActiveChannel();
    });

    this.container.querySelector("#btn-reset-all-curves")?.addEventListener("click", () => {
      this.resetAllCurves();
    });

    // Pointer events on curve canvas
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerUp);
    this.canvas.addEventListener("pointercancel", this.handlePointerUp);
    this.canvas.addEventListener("dblclick", this.handleDoubleClick);

    // Keyboard support: arrow keys nudge active point
    this.canvas.addEventListener("keydown", (e: KeyboardEvent) => {
      if (this.activePointIndex === null) return;
      const pts = this.curves[this.activeChannel];
      const p = pts[this.activePointIndex];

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
        this.onCurvesChange(this.curves);
      }
    });
  }

  public selectChannel(channel: CurveChannel): void {
    this.activeChannel = channel;
    this.activePointIndex = null;

    const tabs = this.container.querySelectorAll(".curve-tab");
    tabs.forEach((t) => {
      const isTarget = t.getAttribute("data-channel") === channel;
      t.classList.toggle("active", isTarget);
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
    this.onCurvesChange(this.curves);
  }

  public resetAllCurves(): void {
    this.curves = createDefaultCurves();
    this.activePointIndex = null;
    this.drawGraph();
    this.onCurvesChange(this.curves);
  }

  public setCurves(curves: CurvesState): void {
    this.curves = {
      master: curves.master.map((p) => ({ ...p })),
      red: curves.red.map((p) => ({ ...p })),
      green: curves.green.map((p) => ({ ...p })),
      blue: curves.blue.map((p) => ({ ...p })),
    };
    this.activePointIndex = null;
    this.drawGraph();
  }

  // Converts 0..255 value coordinates to canvas pixel coordinates
  private valToCanvas(x: number, y: number): { cx: number; cy: number } {
    const pad = 10;
    const w = this.graphSize - pad * 2;
    const h = this.graphSize - pad * 2;
    const cx = pad + (x / 255) * w;
    const cy = pad + ((255 - y) / 255) * h;
    return { cx, cy };
  }

  // Converts canvas pixel coordinates to 0..255 value coordinates
  private canvasToVal(cx: number, cy: number): { x: number; y: number } {
    const pad = 10;
    const w = this.graphSize - pad * 2;
    const h = this.graphSize - pad * 2;
    const x = Math.min(Math.max(Math.round(((cx - pad) / w) * 255), 0), 255);
    const y = Math.min(Math.max(Math.round(((h - (cy - pad)) / h) * 255), 0), 255);
    return { x, y };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const pts = this.curves[this.activeChannel];
    const hitRadius = 14;

    // Check if clicked an existing point
    let foundIndex: number | null = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const pos = this.valToCanvas(p.x, p.y);
      const dist = Math.hypot(cx - pos.cx, cy - pos.cy);
      if (dist <= hitRadius) {
        foundIndex = i;
        break;
      }
    }

    if (foundIndex !== null) {
      this.activePointIndex = foundIndex;
      this.isDragging = true;
      this.canvas.setPointerCapture(e.pointerId);
    } else {
      // Add a new point at this position
      const val = this.canvasToVal(cx, cy);
      // Avoid points too close to existing points on X axis
      const tooClose = pts.some((p) => Math.abs(p.x - val.x) < 8);
      if (!tooClose && pts.length < 8) {
        pts.push(val);
        pts.sort((a, b) => a.x - b.x);
        this.activePointIndex = pts.findIndex((p) => p.x === val.x && p.y === val.y);
        this.isDragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        this.onCurvesChange(this.curves);
      }
    }

    this.drawGraph();
    e.preventDefault();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDragging || this.activePointIndex === null) return;

    const rect = this.canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const val = this.canvasToVal(cx, cy);

    const pts = this.curves[this.activeChannel];
    const idx = this.activePointIndex;

    // Endpoints cannot move on X axis (must stay at x=0 or x=255)
    if (idx === 0) {
      pts[idx].y = val.y;
    } else if (idx === pts.length - 1) {
      pts[idx].y = val.y;
    } else {
      // Intermediate points can move on X and Y, constrained between neighbors
      const minX = pts[idx - 1].x + 3;
      const maxX = pts[idx + 1].x - 3;
      pts[idx].x = Math.min(Math.max(val.x, minX), maxX);
      pts[idx].y = val.y;
    }

    this.drawGraph();
    this.onCurvesChange(this.curves);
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
    const rect = this.canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const pts = this.curves[this.activeChannel];
    const hitRadius = 14;

    for (let i = 1; i < pts.length - 1; i++) {
      const pos = this.valToCanvas(pts[i].x, pts[i].y);
      if (Math.hypot(cx - pos.cx, cy - pos.cy) <= hitRadius) {
        pts.splice(i, 1);
        this.activePointIndex = null;
        this.drawGraph();
        this.onCurvesChange(this.curves);
        break;
      }
    }
  };

  private drawGraph(): void {
    const ctx = this.ctx;
    const size = this.graphSize;
    const pad = 10;
    const w = size - pad * 2;
    const h = size - pad * 2;

    ctx.clearRect(0, 0, size, size);

    // Background
    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, size, size);

    // Subtle grid lines (25%, 50%, 75%)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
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

    // Border around graph
    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.strokeRect(pad, pad, w, h);

    // Neutral diagonal reference line (0->0 to 255->255)
    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.moveTo(pad, pad + h);
    ctx.lineTo(pad + w, pad);
    ctx.stroke();
    ctx.setLineDash([]);

    // Channel curve color mapping
    const channelColors: Record<CurveChannel, string> = {
      master: "#38bdf8",
      red: "#ef4444",
      green: "#10b981",
      blue: "#3b82f6",
    };
    const activeColor = channelColors[this.activeChannel];

    // Compute 256-value LUT using spline
    const pts = this.curves[this.activeChannel];
    const lut = interpolateCurveToLUT(pts);

    // Draw smooth continuous curve
    ctx.beginPath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = activeColor;

    for (let x = 0; x < 256; x++) {
      const { cx, cy } = this.valToCanvas(x, lut[x]);
      if (x === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();

    // Draw control points
    pts.forEach((p, idx) => {
      const { cx, cy } = this.valToCanvas(p.x, p.y);
      const isActive = idx === this.activePointIndex;

      ctx.beginPath();
      ctx.arc(cx, cy, isActive ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? "#ffffff" : activeColor;
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = "#000000";
      ctx.stroke();
    });
  }
}
