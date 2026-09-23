import type { AppMode, PhotoAdjustments, TransformState } from "../types/index.ts";
import { DEFAULT_ADJUSTMENTS, DEFAULT_TRANSFORM, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "../config/frame-styles.ts";

export interface ControlsOptions {
  containerElement: HTMLElement;
  initialAdjustments: PhotoAdjustments;
  initialTransform: TransformState;
  onAdjustmentsChange: (adjustments: PhotoAdjustments) => void;
  onZoomChange: (zoom: number) => void;
  onReset: () => void;
  onExport: () => void;
}

export class ControlsManager {
  private container: HTMLElement;
  private adjustments: PhotoAdjustments;
  private transform: TransformState;
  private onAdjustmentsChange: (adjustments: PhotoAdjustments) => void;
  private onZoomChange: (zoom: number) => void;
  private onReset: () => void;
  private onExport: () => void;

  private zoomInput!: HTMLInputElement;
  private zoomValueEl!: HTMLElement;
  private adjustmentInputs = new Map<keyof PhotoAdjustments, { input: HTMLInputElement; valueEl: HTMLElement }>();
  private downloadButton!: HTMLButtonElement;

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

  private render(): void {
    this.container.innerHTML = `
      <div class="controls-panel">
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

        <!-- Section: Tone & Exposure -->
        <div class="control-section">
          <div class="section-title">
            <span>Tone Curves &amp; Light</span>
            <button type="button" class="btn-text-sm" id="btn-reset-tone" title="Reset Tone Controls">Reset</button>
          </div>

          ${this.renderSlider("brightness", "Brightness", -100, 100, "")}
          ${this.renderSlider("contrast", "Contrast", -100, 100, "")}
          ${this.renderSlider("shadows", "Shadows", -100, 100, "")}
          ${this.renderSlider("midtones", "Midtones", -100, 100, "")}
          ${this.renderSlider("highlights", "Highlights", -100, 100, "")}
        </div>

        <!-- Section: Color & Atmosphere -->
        <div class="control-section">
          <div class="section-title">
            <span>Color &amp; Temperature</span>
            <button type="button" class="btn-text-sm" id="btn-reset-color" title="Reset Color Controls">Reset</button>
          </div>

          ${this.renderSlider("saturation", "Saturation", -100, 100, "")}
          ${this.renderSlider("warmth", "Warmth", -100, 100, "Cool / Warm")}
          ${this.renderSlider("tint", "Tint", -100, 100, "Green / Magenta")}
        </div>

        <!-- Actions -->
        <div class="control-actions">
          <button type="button" id="btn-reset-all" class="btn-secondary w-full">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
            </svg>
            Reset All Adjustments
          </button>

          <button type="button" id="btn-download" class="btn-primary w-full" disabled>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            <span id="btn-download-text">Download PhotoCard (PNG)</span>
          </button>
        </div>
      </div>
    `;

    this.zoomInput = this.container.querySelector("#slider-zoom") as HTMLInputElement;
    this.zoomValueEl = this.container.querySelector("#val-zoom") as HTMLElement;
    this.downloadButton = this.container.querySelector("#btn-download") as HTMLButtonElement;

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

    // Download action
    this.downloadButton.addEventListener("click", () => {
      this.onExport();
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

  public updateExportState(
    hasImage: boolean,
    photoWidth?: number,
    photoHeight?: number,
    isExporting = false,
    mode: AppMode = "photocard"
  ): void {
    this.downloadButton.disabled = !hasImage || isExporting;
    const textEl = this.container.querySelector("#btn-download-text");
    if (!textEl) return;

    if (isExporting) {
      textEl.textContent = "Exporting lossless PNG...";
    } else if (hasImage && photoWidth && photoHeight) {
      const label = mode === "photocard" ? "Download PhotoCard" : "Download Branded Photo";
      textEl.textContent = `${label} (${photoWidth} × ${photoHeight} px)`;
    } else {
      textEl.textContent = "Upload photo to export";
    }
  }
}
