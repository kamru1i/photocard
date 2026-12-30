import type {
  AppMode,
  AspectRatioPreset,
  CanvasFillMode,
  ColorPreset,
  ExportFormat,
  ExportOptions,
  PhotoAdjustments,
  SavedUserPreset,
  TransformState,
} from "../types/index.ts";
import {
  ASPECT_RATIO_PRESETS,
  COLOR_PRESETS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_TRANSFORM,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from "../config/frame-styles.ts";
import { icons } from "./icons.ts";

export interface ControlsOptions {
  containerElement: HTMLElement;
  exportContainerElement?: HTMLElement;
  initialAdjustments: PhotoAdjustments;
  initialTransform: TransformState;
  initialAspectRatio?: AspectRatioPreset;
  initialFillMode?: CanvasFillMode;
  initialSavedPresets?: SavedUserPreset[];
  onAdjustmentsChange: (adjustments: PhotoAdjustments, coalesceKey?: string) => void;
  onZoomChange: (zoom: number, coalesceKey?: string) => void;
  onAspectRatioChange?: (ratio: AspectRatioPreset) => void;
  onFillModeChange?: (fillMode: CanvasFillMode) => void;
  onAutoEnhance?: () => void;
  onApplyColorPreset?: (preset: ColorPreset) => void;
  onSaveUserPreset?: (name: string) => void;
  onApplyUserPreset?: (presetId: string) => void;
  onDeleteUserPreset?: (presetId: string) => void;
  onReset: () => void;
  onExport: (options: ExportOptions) => void;
  onCopyToClipboard?: () => void;
  onExportBatchZip?: (options: ExportOptions) => void;
}

function updateRangeFill(input: HTMLInputElement | null, bidirectional = false): void {
  if (!input) return;
  const min = parseFloat(input.min || "0");
  const max = parseFloat(input.max || "100");
  const val = parseFloat(input.value || "0");
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;

  if (bidirectional) {
    input.style.setProperty("--fill-start", `${Math.min(50, pct)}%`);
    input.style.setProperty("--fill-end", `${Math.max(50, pct)}%`);
  } else {
    input.style.setProperty("--fill-start", "0%");
    input.style.setProperty("--fill-end", `${Math.max(0, Math.min(100, pct))}%`);
  }
}

export class ControlsManager {
  private container: HTMLElement;
  private exportContainer: HTMLElement;
  private adjustments: PhotoAdjustments;
  private transform: TransformState;
  private aspectRatio: AspectRatioPreset;
  private fillMode: CanvasFillMode;
  private savedPresets: SavedUserPreset[];
  private activeColorPresetId: string | null = "natural";

  private onAdjustmentsChange: (adjustments: PhotoAdjustments, coalesceKey?: string) => void;
  private onZoomChange: (zoom: number, coalesceKey?: string) => void;
  private onAspectRatioChange?: (ratio: AspectRatioPreset) => void;
  private onFillModeChange?: (fillMode: CanvasFillMode) => void;
  private onAutoEnhance?: () => void;
  private onApplyColorPreset?: (preset: ColorPreset) => void;
  private onSaveUserPreset?: (name: string) => void;
  private onApplyUserPreset?: (presetId: string) => void;
  private onDeleteUserPreset?: (presetId: string) => void;
  private onReset: () => void;
  private onExport: (options: ExportOptions) => void;
  private onCopyToClipboard?: () => void;
  private onExportBatchZip?: (options: ExportOptions) => void;
  private abortController = new AbortController();

  private exportFormat: ExportFormat = "png";
  private exportQuality = 0.92;
  private isExportingBatch = false;

  private zoomInput!: HTMLInputElement;
  private zoomValueEl!: HTMLElement;
  private fillModeGroupEl!: HTMLElement;
  private autoEnhanceBtn!: HTMLButtonElement;
  private presetNameInput!: HTMLInputElement;
  private savedPresetsListEl!: HTMLElement;
  private adjustmentInputs = new Map<
    keyof PhotoAdjustments,
    { input: HTMLInputElement; valueEl: HTMLElement }
  >();
  private downloadButton!: HTMLButtonElement;
  private copyButton!: HTMLButtonElement;
  private zipExportButton!: HTMLButtonElement;
  private qualityGroupEl!: HTMLElement;
  private qualityInput!: HTMLInputElement;
  private qualityValueEl!: HTMLElement;
  private adjustmentsTabPanel!: HTMLElement;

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

  constructor(options: ControlsOptions) {
    this.container = options.containerElement;
    this.exportContainer = options.exportContainerElement ?? options.containerElement;
    this.adjustments = { ...options.initialAdjustments };
    this.transform = { ...options.initialTransform };
    this.aspectRatio = options.initialAspectRatio ?? "original";
    this.fillMode = options.initialFillMode ?? "cover";
    this.savedPresets = options.initialSavedPresets ? [...options.initialSavedPresets] : [];

    this.onAdjustmentsChange = options.onAdjustmentsChange;
    this.onZoomChange = options.onZoomChange;
    this.onAspectRatioChange = options.onAspectRatioChange;
    this.onFillModeChange = options.onFillModeChange;
    this.onAutoEnhance = options.onAutoEnhance;
    this.onApplyColorPreset = options.onApplyColorPreset;
    this.onSaveUserPreset = options.onSaveUserPreset;
    this.onApplyUserPreset = options.onApplyUserPreset;
    this.onDeleteUserPreset = options.onDeleteUserPreset;
    this.onReset = options.onReset;
    this.onExport = options.onExport;
    this.onCopyToClipboard = options.onCopyToClipboard;
    this.onExportBatchZip = options.onExportBatchZip;

    this.render();
    this.bindEvents();
    this.syncAllFills();
    this.renderSavedPresetsList();
  }

  public destroy(): void {
    this.abortController.abort();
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
      <div id="adjustments-tab-panel" class="adjustments-tab-panel controls-panel">
        <!-- Social Media Aspect Ratio Presets -->
        <div class="control-section">
          <div class="section-title">
            <span>${icons.crop(13)} Canvas Ratio</span>
            <button type="button" class="btn-text-sm" id="btn-reset-zoom" title="Reset Zoom">Reset Zoom</button>
          </div>

          <div class="ratio-preset-grid" role="radiogroup" aria-label="Aspect Ratio Presets">
            ${ASPECT_RATIO_PRESETS.map(
              (p) => `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${this.aspectRatio === p.id ? "true" : "false"}"
                  class="ratio-btn ${this.aspectRatio === p.id ? "active" : ""}"
                  data-ratio="${p.id}"
                  id="ratio-btn-${p.id.replace(":", "x")}"
                >
                  <span class="ratio-label">${p.label}</span>
                  <span class="ratio-sub">${p.sub}</span>
                </button>
              `
            ).join("")}
          </div>

          <div class="fill-mode-row ${this.aspectRatio === "original" ? "hidden" : ""}" id="fill-mode-group">
            <button type="button" class="fill-mode-btn ${this.fillMode === "cover" ? "active" : ""}" data-fill="cover" id="fill-btn-cover">
              Smart Crop
            </button>
            <button type="button" class="fill-mode-btn ${this.fillMode === "blur-fill" ? "active" : ""}" data-fill="blur-fill" id="fill-btn-blur-fill">
              Blur Fill
            </button>
          </div>

          <div class="control-group" style="margin-top: 4px;">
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
          </div>
        </div>

        <!-- Auto-Enhance & 1-Click Color Presets -->
        <div class="control-section">
          <div class="section-title">
            <span>Quick Enhance</span>
            <button type="button" class="btn-auto-enhance" id="btn-auto-enhance" disabled title="Analyze photo exposure & balance automatically">
              ${icons.sparkles(13)} <span>Auto-Enhance</span>
            </button>
          </div>

          <div class="color-presets-grid" role="group" aria-label="Color Presets">
            ${COLOR_PRESETS.map(
              (preset) => `
                <button
                  type="button"
                  class="color-preset-btn ${this.activeColorPresetId === preset.id ? "active" : ""}"
                  data-preset-id="${preset.id}"
                  id="preset-btn-${preset.id}"
                  title="${preset.description}"
                >
                  <span class="preset-swatch" style="background: linear-gradient(135deg, ${preset.swatch[0]}, ${preset.swatch[1]});"></span>
                  <span class="preset-name">${preset.name}</span>
                </button>
              `
            ).join("")}
          </div>
        </div>

        <!-- Light & Exposure -->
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

        <!-- Color & Temperature -->
        <div class="control-section">
          <div class="section-title">
            <span>Color &amp; Temperature</span>
            <button type="button" class="btn-text-sm" id="btn-reset-color" title="Reset Color Controls">Reset</button>
          </div>

          ${this.renderSlider("saturation", "Saturation", -100, 100, "")}
          ${this.renderSlider("warmth", "Warmth", -100, 100, "Cool / Warm")}
          ${this.renderSlider("tint", "Tint", -100, 100, "Green / Magenta")}
        </div>

        <!-- Saved Custom Presets (localStorage) -->
        <div class="control-section">
          <div class="section-title">
            <span>${icons.bookmark(13)} My Presets</span>
            <span class="control-hint">Saved locally</span>
          </div>

          <div class="save-preset-row">
            <input type="text" id="input-preset-name" class="studio-input" maxlength="28" placeholder="Preset name..." aria-label="Custom preset name" />
            <button type="button" class="btn-secondary btn-sm" id="btn-save-preset">Save</button>
          </div>

          <div class="saved-presets-list" id="saved-presets-list"></div>
        </div>

        <div class="control-group">
          <button type="button" id="btn-reset-all" class="btn-secondary w-full">
            ${icons.reset(15)} Reset All Adjustments
          </button>
        </div>
      </div>
    `;

    const exportHtml = `
      <div class="export-panel-pinned" id="export-section-panel">
        <div class="export-format-row">
          <div class="export-format-grid" role="radiogroup" aria-label="Export Image Format">
            <button type="button" role="radio" aria-checked="true" class="export-fmt-btn active" data-fmt="png" id="fmt-btn-png">
              <span class="fmt-title">PNG</span>
              <span class="fmt-sub">Lossless</span>
            </button>
            <button type="button" role="radio" aria-checked="false" class="export-fmt-btn" data-fmt="jpeg" id="fmt-btn-jpeg">
              <span class="fmt-title">JPG</span>
              <span class="fmt-sub">Compact</span>
            </button>
            <button type="button" role="radio" aria-checked="false" class="export-fmt-btn" data-fmt="webp" id="fmt-btn-webp">
              <span class="fmt-title">WebP</span>
              <span class="fmt-sub">Modern HD</span>
            </button>
          </div>
        </div>

        <div class="export-quality-row hidden" id="export-quality-group">
          <label for="slider-export-quality" class="control-name">Quality</label>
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
          <span class="control-val" id="val-export-quality">${Math.round(this.exportQuality * 100)}%</span>
        </div>

        <div class="export-cta-row">
          <button type="button" id="btn-copy-clipboard" class="btn-secondary btn-copy" title="Copy image to clipboard (paste into Facebook, WhatsApp, etc.)" disabled>
            ${icons.copy(16)}
            <span class="sr-only">Copy</span>
          </button>
          <button type="button" id="btn-download" class="btn-primary flex-1" disabled>
            ${icons.download(17)}
            <span id="btn-download-text">Upload photo to export</span>
          </button>
        </div>

        <button type="button" id="btn-export-zip" class="btn-zip w-full hidden">
          ${icons.archive(15)}
          <span id="btn-export-zip-text">Export All as ZIP</span>
        </button>
      </div>
    `;

    if (this.exportContainer === this.container) {
      this.container.insertAdjacentHTML("beforeend", exportHtml);
    } else {
      this.exportContainer.innerHTML = exportHtml;
    }

    this.adjustmentsTabPanel = this.container.querySelector("#adjustments-tab-panel") as HTMLElement;
    this.zoomInput = this.container.querySelector("#slider-zoom") as HTMLInputElement;
    this.zoomValueEl = this.container.querySelector("#val-zoom") as HTMLElement;
    this.fillModeGroupEl = this.container.querySelector("#fill-mode-group") as HTMLElement;
    this.autoEnhanceBtn = this.container.querySelector("#btn-auto-enhance") as HTMLButtonElement;
    this.presetNameInput = this.container.querySelector("#input-preset-name") as HTMLInputElement;
    this.savedPresetsListEl = this.container.querySelector("#saved-presets-list") as HTMLElement;

    this.downloadButton = this.exportContainer.querySelector("#btn-download") as HTMLButtonElement;
    this.copyButton = this.exportContainer.querySelector("#btn-copy-clipboard") as HTMLButtonElement;
    this.zipExportButton = this.exportContainer.querySelector("#btn-export-zip") as HTMLButtonElement;
    this.qualityGroupEl = this.exportContainer.querySelector("#export-quality-group") as HTMLElement;
    this.qualityInput = this.exportContainer.querySelector("#slider-export-quality") as HTMLInputElement;
    this.qualityValueEl = this.exportContainer.querySelector("#val-export-quality") as HTMLElement;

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
            ${hint ? `<span class="control-hint">${hint}</span>` : ""}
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
          class="range-slider bidirectional"
          aria-label="${label}"
        />
      </div>
    `;
  }

  private syncAllFills(): void {
    updateRangeFill(this.zoomInput, false);
    updateRangeFill(this.qualityInput, false);
    this.adjustmentInputs.forEach(({ input }) => updateRangeFill(input, true));
  }

  private renderSavedPresetsList(): void {
    if (!this.savedPresetsListEl) return;
    if (this.savedPresets.length === 0) {
      this.savedPresetsListEl.innerHTML = `<span class="control-hint-block">No saved presets yet. Customize your look and click Save.</span>`;
      return;
    }

    this.savedPresetsListEl.innerHTML = this.savedPresets
      .map(
        (p) => `
          <div class="saved-preset-chip">
            <button type="button" class="saved-preset-apply" data-preset-id="${p.id}" title="Apply ${this.escapeAttr(p.name)}">
              ${this.escapeHtml(p.name)}
            </button>
            <button type="button" class="saved-preset-delete" data-delete-id="${p.id}" title="Delete preset" aria-label="Delete ${this.escapeAttr(p.name)}">
              ${icons.x(12)}
            </button>
          </div>
        `
      )
      .join("");

    const { signal } = this.abortController;
    this.savedPresetsListEl.querySelectorAll(".saved-preset-apply").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const id = btn.getAttribute("data-preset-id");
          if (id) this.onApplyUserPreset?.(id);
        },
        { signal }
      );
    });

    this.savedPresetsListEl.querySelectorAll(".saved-preset-delete").forEach((btn) => {
      btn.addEventListener(
        "click",
        (e) => {
          e.stopPropagation();
          const id = btn.getAttribute("data-delete-id");
          if (id) this.onDeleteUserPreset?.(id);
        },
        { signal }
      );
    });
  }

  private escapeAttr(value: string): string {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  private escapeHtml(value: string): string {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  private bindEvents(): void {
    this.abortController.abort();
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    // Aspect ratio preset buttons
    this.container.querySelectorAll(".ratio-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const ratio = btn.getAttribute("data-ratio") as AspectRatioPreset;
          if (!ratio) return;
          this.setAspectRatio(ratio);
          this.onAspectRatioChange?.(ratio);
        },
        { signal }
      );
    });

    // Fill mode toggle (cover vs blur-fill)
    this.container.querySelectorAll(".fill-mode-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const mode = btn.getAttribute("data-fill") as CanvasFillMode;
          if (!mode) return;
          this.setFillMode(mode);
          this.onFillModeChange?.(mode);
        },
        { signal }
      );
    });

    // Auto-Enhance
    this.autoEnhanceBtn?.addEventListener(
      "click",
      () => {
        this.activeColorPresetId = null;
        this.syncColorPresetButtons();
        this.onAutoEnhance?.();
      },
      { signal }
    );

    // 1-Click Color Presets
    this.container.querySelectorAll(".color-preset-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const id = btn.getAttribute("data-preset-id");
          const preset = COLOR_PRESETS.find((p) => p.id === id);
          if (!preset) return;
          this.activeColorPresetId = preset.id;
          this.syncColorPresetButtons();
          this.onApplyColorPreset?.(preset);
        },
        { signal }
      );
    });

    // Save custom preset
    this.container.querySelector("#btn-save-preset")?.addEventListener(
      "click",
      () => {
        const name = this.presetNameInput?.value.trim() || "";
        if (!name) {
          this.presetNameInput?.focus();
          return;
        }
        this.onSaveUserPreset?.(name);
        if (this.presetNameInput) this.presetNameInput.value = "";
      },
      { signal }
    );

    this.presetNameInput?.addEventListener(
      "keydown",
      (e: KeyboardEvent) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const name = this.presetNameInput.value.trim();
          if (name) {
            this.onSaveUserPreset?.(name);
            this.presetNameInput.value = "";
          }
        }
      },
      { signal }
    );

    // Zoom slider
    this.zoomInput?.addEventListener(
      "input",
      () => {
        const zoom = parseFloat(this.zoomInput.value);
        this.transform.zoom = zoom;
        this.zoomValueEl.textContent = `${zoom.toFixed(2)}×`;
        updateRangeFill(this.zoomInput, false);
        this.onZoomChange(zoom, "zoom");
      },
      { signal }
    );

    this.container.querySelector("#btn-reset-zoom")?.addEventListener(
      "click",
      () => {
        this.setZoom(DEFAULT_TRANSFORM.zoom);
        this.onZoomChange(DEFAULT_TRANSFORM.zoom);
      },
      { signal }
    );

    // Adjustment sliders
    this.adjustmentInputs.forEach(({ input, valueEl }, key) => {
      input.addEventListener(
        "input",
        () => {
          const val = parseInt(input.value, 10);
          this.adjustments[key] = val;
          valueEl.textContent = val > 0 ? `+${val}` : `${val}`;
          updateRangeFill(input, true);
          this.activeColorPresetId = null;
          this.syncColorPresetButtons();
          this.onAdjustmentsChange({ ...this.adjustments }, `adj-${key}`);
        },
        { signal }
      );

      this.container.querySelector(`#btn-reset-${key}`)?.addEventListener(
        "click",
        () => {
          this.setSingleAdjustment(key, DEFAULT_ADJUSTMENTS[key]);
        },
        { signal }
      );
    });

    // Section resets
    this.container.querySelector("#btn-reset-tone")?.addEventListener(
      "click",
      () => {
        const toneKeys: (keyof PhotoAdjustments)[] = [
          "brightness",
          "contrast",
          "shadows",
          "midtones",
          "highlights",
        ];
        toneKeys.forEach((k) => this.setSingleAdjustment(k, DEFAULT_ADJUSTMENTS[k], false));
        this.activeColorPresetId = null;
        this.syncColorPresetButtons();
        this.onAdjustmentsChange({ ...this.adjustments });
      },
      { signal }
    );

    this.container.querySelector("#btn-reset-color")?.addEventListener(
      "click",
      () => {
        const colorKeys: (keyof PhotoAdjustments)[] = ["saturation", "warmth", "tint"];
        colorKeys.forEach((k) => this.setSingleAdjustment(k, DEFAULT_ADJUSTMENTS[k], false));
        this.activeColorPresetId = null;
        this.syncColorPresetButtons();
        this.onAdjustmentsChange({ ...this.adjustments });
      },
      { signal }
    );

    this.container.querySelector("#btn-reset-all")?.addEventListener(
      "click",
      () => {
        this.resetAll();
        this.onReset();
      },
      { signal }
    );

    // Export Format selection buttons
    const fmtBtns = this.exportContainer.querySelectorAll(".export-fmt-btn");
    fmtBtns.forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const fmt = btn.getAttribute("data-fmt") as ExportFormat;
          if (!fmt) return;
          this.exportFormat = fmt;
          fmtBtns.forEach((b) => {
            const isMatch = b.getAttribute("data-fmt") === fmt;
            b.classList.toggle("active", isMatch);
            b.setAttribute("aria-checked", isMatch ? "true" : "false");
          });
          this.qualityGroupEl?.classList.toggle("hidden", fmt === "png");
          this.refreshDownloadLabel();
        },
        { signal }
      );
    });

    this.qualityInput?.addEventListener(
      "input",
      () => {
        const val = parseInt(this.qualityInput.value, 10);
        this.exportQuality = val / 100;
        if (this.qualityValueEl) {
          this.qualityValueEl.textContent = `${val}%`;
        }
        updateRangeFill(this.qualityInput, false);
      },
      { signal }
    );

    this.downloadButton?.addEventListener(
      "click",
      () => this.onExport(this.getExportOptions()),
      { signal }
    );

    this.copyButton?.addEventListener(
      "click",
      () => this.onCopyToClipboard?.(),
      { signal }
    );

    this.zipExportButton?.addEventListener(
      "click",
      () => this.onExportBatchZip?.(this.getExportOptions()),
      { signal }
    );
  }

  private syncColorPresetButtons(): void {
    this.container.querySelectorAll(".color-preset-btn").forEach((btn) => {
      btn.classList.toggle(
        "active",
        Boolean(this.activeColorPresetId && btn.getAttribute("data-preset-id") === this.activeColorPresetId)
      );
    });
  }

  public setAspectRatio(ratio: AspectRatioPreset): void {
    this.aspectRatio = ratio;
    this.container.querySelectorAll(".ratio-btn").forEach((btn) => {
      const isMatch = btn.getAttribute("data-ratio") === ratio;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-checked", isMatch ? "true" : "false");
    });
    this.fillModeGroupEl?.classList.toggle("hidden", ratio === "original");
  }

  public setFillMode(mode: CanvasFillMode): void {
    this.fillMode = mode;
    this.container.querySelectorAll(".fill-mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-fill") === mode);
    });
  }

  public setSavedPresets(presets: SavedUserPreset[]): void {
    this.savedPresets = [...presets];
    this.renderSavedPresetsList();
  }

  public setAdjustments(adjustments: PhotoAdjustments): void {
    this.adjustments = { ...adjustments };
    this.adjustmentInputs.forEach(({ input, valueEl }, key) => {
      const val = this.adjustments[key];
      input.value = val.toString();
      valueEl.textContent = val > 0 ? `+${val}` : `${val}`;
      updateRangeFill(input, true);
    });
  }

  public setZoom(zoom: number): void {
    this.transform.zoom = zoom;
    if (this.zoomInput) {
      this.zoomInput.value = zoom.toString();
      updateRangeFill(this.zoomInput, false);
    }
    if (this.zoomValueEl) this.zoomValueEl.textContent = `${zoom.toFixed(2)}×`;
  }

  public setSingleAdjustment(key: keyof PhotoAdjustments, val: number, emit = true): void {
    this.adjustments[key] = val;
    const item = this.adjustmentInputs.get(key);
    if (item) {
      item.input.value = val.toString();
      item.valueEl.textContent = val > 0 ? `+${val}` : `${val}`;
      updateRangeFill(item.input, true);
    }
    if (emit) {
      this.activeColorPresetId = null;
      this.syncColorPresetButtons();
      this.onAdjustmentsChange({ ...this.adjustments });
    }
  }

  public resetAll(): void {
    this.setZoom(DEFAULT_TRANSFORM.zoom);
    this.setAspectRatio("original");
    this.setFillMode("cover");
    this.activeColorPresetId = "natural";
    this.syncColorPresetButtons();
    this.setAdjustments(DEFAULT_ADJUSTMENTS);
  }

  public setBatchCount(count: number, isExportingBatch = false, progressText = ""): void {
    this.isExportingBatch = isExportingBatch;
    const showZip = count >= 2;
    this.zipExportButton?.classList.toggle("hidden", !showZip);
    if (this.zipExportButton) {
      this.zipExportButton.disabled = isExportingBatch;
    }
    const textEl = this.exportContainer.querySelector("#btn-export-zip-text");
    if (textEl) {
      textEl.textContent = isExportingBatch
        ? progressText || "Packing ZIP..."
        : `Export All ${count} Photos (ZIP)`;
    }
  }

  private refreshDownloadLabel(): void {
    const { hasImage, photoWidth, photoHeight, isExporting, mode } = this.lastExportMeta;
    const textEl = this.exportContainer.querySelector("#btn-download-text");
    if (!textEl) return;

    const fmtTag = this.exportFormat === "jpeg" ? "JPG" : this.exportFormat.toUpperCase();
    if (isExporting) {
      textEl.textContent = `Exporting ${fmtTag}...`;
    } else if (hasImage && photoWidth && photoHeight) {
      const label = mode === "photocard" ? `Download ${fmtTag}` : `Export ${fmtTag}`;
      textEl.textContent = `${label} · ${photoWidth}×${photoHeight}`;
    } else {
      textEl.textContent = `Upload photo (${fmtTag})`;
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
    if (this.downloadButton) {
      this.downloadButton.disabled = !hasImage || isExporting || this.isExportingBatch;
    }
    if (this.copyButton) {
      this.copyButton.disabled = !hasImage || isExporting || this.isExportingBatch;
    }
    if (this.autoEnhanceBtn) {
      this.autoEnhanceBtn.disabled = !hasImage;
    }
    this.refreshDownloadLabel();
  }
}
