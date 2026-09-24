import type { AppMode, ExportFormat, ExportOptions, PhotoAdjustments, TransformState } from "../types/index.ts";
import { DEFAULT_ADJUSTMENTS, DEFAULT_TRANSFORM, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "../config/frame-styles.ts";

export interface ControlsOptions {
  containerElement: HTMLElement;
  initialAdjustments: PhotoAdjustments;
  initialTransform: TransformState;
  onAdjustmentsChange: (adjustments: PhotoAdjustments) => void;
  onZoomChange: (zoom: number) => void;
  onReset: () => void;
  onExport: (options: ExportOptions) => void;
}

export class ControlsManager {
  private container: HTMLElement;
  private adjustments: PhotoAdjustments;
  private transform: TransformState;
  private onAdjustmentsChange: (adjustments: PhotoAdjustments) => void;
  private onZoomChange: (zoom: number) => void;
  private onReset: () => void;
  private onExport: (options: ExportOptions) => void;

  private exportFormat: ExportFormat = "png";
  private exportQuality = 0.95;

  private zoomInput!: HTMLInputElement;
  private zoomValueEl!: HTMLElement;
  private adjustmentInputs = new Map<keyof PhotoAdjustments, { input: HTMLInputElement; valueEl: HTMLElement }>();
  private downloadButton!: HTMLButtonElement;
  private qualityGroupEl!: HTMLElement;
  private qualityInput!: HTMLInputElement;
  private qualityValueEl!: HTMLElement;
  private adjustmentsTabPanel!: HTMLElement;

  constructor(options: ControlsOptions) {
    this.container = options.containerElement;
    this.adjustments = { ...options.initialAdjustments };
    this.transform = { ...options.initialTransform };
    this.onAdjustmentsChange = options.onAdjustmentsChange;
    this.onZoomChange = options.onZoomChange;
    this.onReset = options.onReset;
    this.onExport = options.onExport;

    this.render();
    this.bindEvents();
  }

  public getExportOptions(): ExportOptions {
    return {
      format: this.exportFormat,
      quality: this.exportQuality,
    };
  }

  public setAdjustmentsTabVisible(visible: boolean): void {
    this.adjustmentsTabPanel?.classList.toggle("hidden", !visible);
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="controls-panel">
        <!-- Tab 2 Content: Composition, Light & Exposure, Color & Temperature -->
        <div id="adjustments-tab-panel" class="adjustments-tab-panel">
          <!-- Section: Composition / Zoom -->
          <div class="control-section">
            <div class="section-title">
              <span>Composition</span>
              <button type="button" class="btn-text-sm" id="btn-reset-zoom" title="Reset Zoom">Reset</button>
            </div>

            <div class="control-group">
              <div class="control-header">
                <label for="slider-zoom" class="control-name">Zoom</label>
                <span class="control-val" id="val-zoom">${this.transform.zoom.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                id="slider-zoom"
                min="${ZOOM_MIN}"
                max="${ZOOM_MAX}"
                step="${ZOOM_STEP}"
                value="${this.transform.zoom}"
                class="range-slider"
                aria-label="Image Zoom"
              />
              <div class="slider-ticks">
                <span>1× (Cover)</span>
                <span>2.5×</span>
                <span>5×</span>
              </div>
            </div>
          </div>

          <!-- Section: Light & Exposure (renamed to avoid conflict with RGB Tone Curves tab) -->
          <div class="control-section">
            <div class="section-title">
              <span>Light &amp; Exposure</span>
              <button type="button" class="btn-text-sm" id="btn-reset-tone" title="Reset Light & Exposure Controls">Reset</button>
            </div>

            ${this.renderSlider("brightness", "Brightness", -100, 100, "")}
            ${this.renderSlider("contrast", "Contrast", -100, 100, "")}
            ${this.renderSlider("shadows", "Shadows", -100, 100, "")}
            ${this.renderSlider("midtones", "Midtones", -100, 100, "")}
            ${this.renderSlider("highlights", "Highlights", -100, 100, "")}
          </div>

          <!-- Section: Color & Temperature -->
          <div class="control-section">
            <div class="section-title">
              <span>Color &amp; Temperature</span>
              <button type="button" class="btn-text-sm" id="btn-reset-color" title="Reset Color Controls">Reset</button>
            </div>

            ${this.renderSlider("saturation", "Saturation", -100, 100, "")}
            ${this.renderSlider("warmth", "Warmth", -100, 100, "Cool / Warm")}
            ${this.renderSlider("tint", "Tint", -100, 100, "Green / Magenta")}
          </div>

          <div class="control-group" style="margin-top: 8px;">
            <button type="button" id="btn-reset-all" class="btn-secondary w-full">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                <path d="M3 3v5h5"/>
              </svg>
              Reset All Adjustments
            </button>
          </div>
        </div>

        <!-- Persistent Export Section (Always visible across tabs) -->
        <div class="control-actions export-panel" id="export-section-panel">
          <div class="export-format-box">
            <div class="control-header" style="margin-bottom: 6px;">
              <label class="control-name">Export Image Format</label>
              <span class="control-hint">Full Master Resolution</span>
            </div>
            <div class="export-format-grid" role="radiogroup" aria-label="Export Image Format">
              <button type="button" class="export-fmt-btn active" data-fmt="png" id="fmt-btn-png">
                <span class="fmt-title">PNG</span>
                <span class="fmt-sub">Lossless</span>
              </button>
              <button type="button" class="export-fmt-btn" data-fmt="jpeg" id="fmt-btn-jpeg">
                <span class="fmt-title">JPG</span>
                <span class="fmt-sub">Compact</span>
              </button>
              <button type="button" class="export-fmt-btn" data-fmt="webp" id="fmt-btn-webp">
                <span class="fmt-title">WebP</span>
                <span class="fmt-sub">Modern HD</span>
              </button>
            </div>

            <div class="control-group hidden" id="export-quality-group" style="margin-top: 10px;">
              <div class="control-header">
                <label for="slider-export-quality" class="control-name">Compression Quality</label>
                <span class="control-val" id="val-export-quality">${Math.round(this.exportQuality * 100)}%</span>
              </div>
              <input
                type="range"
                id="slider-export-quality"
                min="50"
                max="100"
                step="1"
                value="${Math.round(this.exportQuality * 100)}"
                class="range-slider"
                aria-label="Export Compression Quality"
              />
            </div>
          </div>

          <button type="button" id="btn-download" class="btn-primary w-full" disabled>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            <span id="btn-download-text">Download (PNG)</span>
          </button>
        </div>
      </div>
    `;

    this.adjustmentsTabPanel = this.container.querySelector("#adjustments-tab-panel") as HTMLElement;
    this.zoomInput = this.container.querySelector("#slider-zoom") as HTMLInputElement;
    this.zoomValueEl = this.container.querySelector("#val-zoom") as HTMLElement;
    this.downloadButton = this.container.querySelector("#btn-download") as HTMLButtonElement;
    this.qualityGroupEl = this.container.querySelector("#export-quality-group") as HTMLElement;
    this.qualityInput = this.container.querySelector("#slider-export-quality") as HTMLInputElement;
    this.qualityValueEl = this.container.querySelector("#val-export-quality") as HTMLElement;

    // Cache slider elements
    const keys: (keyof PhotoAdjustments)[] = [
      "brightness",
      "contrast",
      "shadows",
      "midtones",
      "highlights",
      "saturation",
      "warmth",
      "tint",
    ];

    keys.forEach((key) => {
      const input = this.container.querySelector(`#slider-${key}`) as HTMLInputElement;
      const valueEl = this.container.querySelector(`#val-${key}`) as HTMLElement;
      if (input && valueEl) {
        this.adjustmentInputs.set(key, { input, valueEl });
      }
    });
  }

  private renderSlider(
    key: keyof PhotoAdjustments,
    label: string,
    min: number,
    max: number,
    hint: string
  ): string {
    const val = this.adjustments[key];
    const displayVal = val > 0 ? `+${val}` : `${val}`;

    return `
      <div class="control-group">
        <div class="control-header">
          <label for="slider-${key}" class="control-name">
            ${label}
            ${hint ? `<span class="control-hint">(${hint})</span>` : ""}
          </label>
          <button type="button" class="val-badge" id="btn-reset-${key}" title="Reset ${label}">
            <span id="val-${key}">${displayVal}</span>
          </button>
        </div>
        <input
          type="range"
          id="slider-${key}"
          min="${min}"
          max="${max}"
          step="1"
          value="${val}"
          class="range-slider"
          aria-label="${label}"
        />
      </div>
    `;
  }

  private bindEvents(): void {
    // Zoom slider
    this.zoomInput.addEventListener("input", () => {
      const zoom = parseFloat(this.zoomInput.value);
      this.transform.zoom = zoom;
      this.zoomValueEl.textContent = `${zoom.toFixed(2)}×`;
      this.onZoomChange(zoom);
    });

    // Reset Zoom
    this.container.querySelector("#btn-reset-zoom")?.addEventListener("click", () => {
      this.setZoom(DEFAULT_TRANSFORM.zoom);
      this.onZoomChange(DEFAULT_TRANSFORM.zoom);
    });

    // Adjustment sliders
    this.adjustmentInputs.forEach(({ input, valueEl }, key) => {
      input.addEventListener("input", () => {
        const val = parseInt(input.value, 10);
        this.adjustments[key] = val;
        valueEl.textContent = val > 0 ? `+${val}` : `${val}`;
        this.onAdjustmentsChange({ ...this.adjustments });
      });

      // Individual reset by clicking value badge
      this.container.querySelector(`#btn-reset-${key}`)?.addEventListener("click", () => {
        this.setSingleAdjustment(key, DEFAULT_ADJUSTMENTS[key]);
      });
    });

    // Section resets
    this.container.querySelector("#btn-reset-tone")?.addEventListener("click", () => {
      const toneKeys: (keyof PhotoAdjustments)[] = ["brightness", "contrast", "shadows", "midtones", "highlights"];
      toneKeys.forEach((k) => this.setSingleAdjustment(k, DEFAULT_ADJUSTMENTS[k], false));
      this.onAdjustmentsChange({ ...this.adjustments });
    });

    this.container.querySelector("#btn-reset-color")?.addEventListener("click", () => {
      const colorKeys: (keyof PhotoAdjustments)[] = ["saturation", "warmth", "tint"];
      colorKeys.forEach((k) => this.setSingleAdjustment(k, DEFAULT_ADJUSTMENTS[k], false));
      this.onAdjustmentsChange({ ...this.adjustments });
    });

    // Reset all
    this.container.querySelector("#btn-reset-all")?.addEventListener("click", () => {
      this.resetAll();
      this.onReset();
    });

    // Export Format selection buttons
    const fmtBtns = this.container.querySelectorAll(".export-fmt-btn");
    fmtBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const fmt = btn.getAttribute("data-fmt") as ExportFormat;
        if (fmt) {
          this.exportFormat = fmt;
          fmtBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-fmt") === fmt));
          this.qualityGroupEl?.classList.toggle("hidden", fmt === "png");
          this.refreshDownloadLabel();
        }
      });
    });

    // Export Quality slider
    this.qualityInput?.addEventListener("input", () => {
      const val = parseInt(this.qualityInput.value, 10);
      this.exportQuality = val / 100;
      if (this.qualityValueEl) {
        this.qualityValueEl.textContent = `${val}%`;
      }
    });

    // Download action
    this.downloadButton.addEventListener("click", () => {
      this.onExport({
        format: this.exportFormat,
        quality: this.exportQuality,
      });
    });
  }

  public setZoom(zoom: number): void {
    this.transform.zoom = zoom;
    if (this.zoomInput) this.zoomInput.value = zoom.toString();
    if (this.zoomValueEl) this.zoomValueEl.textContent = `${zoom.toFixed(2)}×`;
  }

  public setSingleAdjustment(key: keyof PhotoAdjustments, val: number, emit = true): void {
    this.adjustments[key] = val;
    const item = this.adjustmentInputs.get(key);
    if (item) {
      item.input.value = val.toString();
      item.valueEl.textContent = val > 0 ? `+${val}` : `${val}`;
    }
    if (emit) {
      this.onAdjustmentsChange({ ...this.adjustments });
    }
  }

  public resetAll(): void {
    this.setZoom(DEFAULT_TRANSFORM.zoom);
    Object.keys(DEFAULT_ADJUSTMENTS).forEach((k) => {
      const key = k as keyof PhotoAdjustments;
      this.setSingleAdjustment(key, DEFAULT_ADJUSTMENTS[key], false);
    });
  }

  private lastExportMeta: {
    hasImage: boolean;
    photoWidth?: number;
    photoHeight?: number;
    isExporting: boolean;
    mode: AppMode;
  } = {
    hasImage: false,
    isExporting: false,
    mode: "photocard",
  };

  private refreshDownloadLabel(): void {
    const { hasImage, photoWidth, photoHeight, isExporting, mode } = this.lastExportMeta;
    const textEl = this.container.querySelector("#btn-download-text");
    if (!textEl) return;

    const fmtTag = this.exportFormat === "jpeg" ? "JPG" : this.exportFormat.toUpperCase();
    if (isExporting) {
      textEl.textContent = `Exporting ${fmtTag}...`;
    } else if (hasImage && photoWidth && photoHeight) {
      const label = mode === "photocard" ? `Download ${fmtTag}` : `Download Branded ${fmtTag}`;
      textEl.textContent = `${label} (${photoWidth} × ${photoHeight} px)`;
    } else {
      textEl.textContent = `Upload photo to export (${fmtTag})`;
    }
  }

  public updateExportState(
    hasImage: boolean,
    photoWidth?: number,
    photoHeight?: number,
    isExporting = false,
    mode: AppMode = "photocard"
  ): void {
    this.lastExportMeta = { hasImage, photoWidth, photoHeight, isExporting, mode };
    this.downloadButton.disabled = !hasImage || isExporting;
    this.refreshDownloadLabel();
  }
}
