import type { LogoPlacement, LogoSide, NormalLogoSettings } from "../types/index.ts";
import { DEFAULT_NORMALLOGO_SETTINGS } from "../config/frame-styles.ts";

export interface LogoControlsOptions {
  containerElement: HTMLElement;
  initialSettings: NormalLogoSettings;
  onSettingsChange: (settings: NormalLogoSettings) => void;
}

export class LogoControls {
  private container: HTMLElement;
  private settings: NormalLogoSettings;
  private onSettingsChange: (settings: NormalLogoSettings) => void;

  private scaleInput!: HTMLInputElement;
  private scaleValEl!: HTMLElement;
  private marginInput!: HTMLInputElement;
  private marginValEl!: HTMLElement;
  private whiteCheckbox!: HTMLInputElement;
  private shadowCheckbox!: HTMLInputElement;
  private shadowBlurInput!: HTMLInputElement;
  private shadowBlurValEl!: HTMLElement;
  private shadowOpacityInput!: HTMLInputElement;
  private shadowOpacityValEl!: HTMLElement;

  constructor(options: LogoControlsOptions) {
    this.container = options.containerElement;
    this.settings = {
      ...options.initialSettings,
      shadow: { ...options.initialSettings.shadow },
    };
    this.onSettingsChange = options.onSettingsChange;

    this.render();
    this.bindEvents();
  }

  private render(): void {
    const hasFreePos = Boolean(this.settings.freePosition);

    this.container.innerHTML = `
      <div class="control-section logo-section" id="logo-controls-panel">
        <div class="section-title">
          <span>Biqolpo Logo on Photo</span>
          <button type="button" class="btn-text-sm" id="btn-reset-logo" title="Reset Logo Placement">Reset</button>
        </div>

        <!-- Interactive Drag Tip -->
        <div class="drag-hint-banner">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="5 9 2 12 5 15"></polyline>
            <polyline points="9 5 12 2 15 5"></polyline>
            <polyline points="15 19 12 22 9 19"></polyline>
            <polyline points="19 9 22 12 19 15"></polyline>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <line x1="12" y1="2" x2="12" y2="22"></line>
          </svg>
          <span>Click &amp; drag logo anywhere directly on the preview!</span>
        </div>

        ${
          hasFreePos
            ? `
            <div class="free-pos-badge-row">
              <span class="control-hint">Custom position: (${this.settings.freePosition?.xPercent}%, ${this.settings.freePosition?.yPercent}%)</span>
              <button type="button" class="btn-text-sm" id="btn-snap-preset">Snap to Corner</button>
            </div>
          `
            : ""
        }

        <!-- Placement Presets -->
        <div class="control-group">
          <label class="control-name">Placement Presets</label>
          <div class="placement-grid" role="group" aria-label="Logo Position Presets">
            <button 
              type="button" 
              class="pos-btn ${!hasFreePos && this.settings.placement === "left-top" ? "active" : ""}" 
              data-pos="left-top"
              id="seg-logo-top-left"
            >
              Top Left
            </button>
            <button 
              type="button" 
              class="pos-btn ${!hasFreePos && this.settings.placement === "top-middle" ? "active" : ""}" 
              data-pos="top-middle"
              id="seg-logo-top-middle"
            >
              Top Mid
            </button>
            <button 
              type="button" 
              class="pos-btn ${!hasFreePos && this.settings.placement === "right-top" ? "active" : ""}" 
              data-pos="right-top"
              id="seg-logo-top-right"
            >
              Top Right
            </button>
            <button 
              type="button" 
              class="pos-btn ${!hasFreePos && (this.settings.placement === "left-bottom" || this.settings.placement === "left") ? "active" : ""}" 
              data-pos="left-bottom"
              id="seg-logo-bottom-left"
            >
              Bottom Left
            </button>
            <button 
              type="button" 
              class="pos-btn ${!hasFreePos && this.settings.placement === "bottom-middle" ? "active" : ""}" 
              data-pos="bottom-middle"
              id="seg-logo-bottom-middle"
            >
              Bottom Mid
            </button>
            <button 
              type="button" 
              class="pos-btn ${!hasFreePos && (this.settings.placement === "right-bottom" || this.settings.placement === "right") ? "active" : ""}" 
              data-pos="right-bottom"
              id="seg-logo-bottom-right"
            >
              Bottom Right
            </button>
          </div>
        </div>

        <!-- Size Slider -->
        <div class="control-group">
          <div class="control-header">
            <label for="slider-logo-size" class="control-name">Logo Size</label>
            <span class="control-val" id="val-logo-size">${Math.round(this.settings.logoScale * 100)}%</span>
          </div>
          <input 
            type="range" 
            id="slider-logo-size" 
            min="10" 
            max="50" 
            step="1" 
            value="${Math.round(this.settings.logoScale * 100)}" 
            class="range-slider"
            aria-label="Logo Size"
          />
        </div>

        <!-- Margin Offset Slider (Preset Placement) -->
        <div class="control-group ${hasFreePos ? "hidden" : ""}" id="logo-margin-group">
          <div class="control-header">
            <label for="slider-logo-margin" class="control-name">Corner Margin</label>
            <span class="control-val" id="val-logo-margin">${this.settings.offsetX}%</span>
          </div>
          <input 
            type="range" 
            id="slider-logo-margin" 
            min="1.0" 
            max="8.0" 
            step="0.5" 
            value="${this.settings.offsetX}" 
            class="range-slider"
            aria-label="Corner Margin"
          />
        </div>

        <!-- Drop Shadow Controls for Visibility -->
        <div class="control-section sub-section">
          <div class="control-group checkbox-group">
            <label class="checkbox-label" for="chk-logo-shadow">
              <input type="checkbox" id="chk-logo-shadow" ${this.settings.shadow.enabled ? "checked" : ""} />
              <span>Add Shadow for Better Visibility</span>
            </label>
          </div>

          <div class="shadow-controls-body ${this.settings.shadow.enabled ? "" : "hidden"}" id="logo-shadow-body">
            <!-- Shadow Blur -->
            <div class="control-group">
              <div class="control-header">
                <label for="slider-logo-shadow-blur" class="control-name">Shadow Blur</label>
                <span class="control-val" id="val-logo-shadow-blur">${this.settings.shadow.blur}px</span>
              </div>
              <input 
                type="range" 
                id="slider-logo-shadow-blur" 
                min="0" 
                max="40" 
                step="1" 
                value="${this.settings.shadow.blur}" 
                class="range-slider"
              />
            </div>

            <!-- Shadow Opacity -->
            <div class="control-group">
              <div class="control-header">
                <label for="slider-logo-shadow-opacity" class="control-name">Shadow Intensity</label>
                <span class="control-val" id="val-logo-shadow-opacity">${Math.round(this.settings.shadow.opacity * 100)}%</span>
              </div>
              <input 
                type="range" 
                id="slider-logo-shadow-opacity" 
                min="10" 
                max="100" 
                step="5" 
                value="${Math.round(this.settings.shadow.opacity * 100)}" 
                class="range-slider"
              />
            </div>
          </div>
        </div>

        <!-- White Logo Variant Toggle -->
        <div class="control-group checkbox-group">
          <label class="checkbox-label" for="chk-logo-white">
            <input type="checkbox" id="chk-logo-white" ${this.settings.useWhite ? "checked" : ""} />
            <span>Use White Logo (for dark backgrounds)</span>
          </label>
        </div>
      </div>
    `;

    this.scaleInput = this.container.querySelector("#slider-logo-size") as HTMLInputElement;
    this.scaleValEl = this.container.querySelector("#val-logo-size") as HTMLElement;
    this.marginInput = this.container.querySelector("#slider-logo-margin") as HTMLInputElement;
    this.marginValEl = this.container.querySelector("#val-logo-margin") as HTMLElement;
    this.whiteCheckbox = this.container.querySelector("#chk-logo-white") as HTMLInputElement;
    this.shadowCheckbox = this.container.querySelector("#chk-logo-shadow") as HTMLInputElement;
    this.shadowBlurInput = this.container.querySelector("#slider-logo-shadow-blur") as HTMLInputElement;
    this.shadowBlurValEl = this.container.querySelector("#val-logo-shadow-blur") as HTMLElement;
    this.shadowOpacityInput = this.container.querySelector("#slider-logo-shadow-opacity") as HTMLInputElement;
    this.shadowOpacityValEl = this.container.querySelector("#val-logo-shadow-opacity") as HTMLElement;
  }

  private bindEvents(): void {
    // Placement buttons
    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const pos = btn.getAttribute("data-pos") as LogoPlacement | LogoSide;
        if (pos) {
          this.settings.placement = pos;
          this.settings.freePosition = null; // Clear free position to snap back
          posBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-pos") === pos));
          this.render();
          this.bindEvents();
          this.onSettingsChange({ ...this.settings });
        }
      });
    });

    // Snap to corner button
    this.container.querySelector("#btn-snap-preset")?.addEventListener("click", () => {
      this.settings.freePosition = null;
      this.render();
      this.bindEvents();
      this.onSettingsChange({ ...this.settings });
    });

    // Scale slider
    this.scaleInput?.addEventListener("input", () => {
      const val = parseInt(this.scaleInput.value, 10);
      this.settings.logoScale = val / 100;
      this.scaleValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // Margin slider
    this.marginInput?.addEventListener("input", () => {
      const val = parseFloat(this.marginInput.value);
      this.settings.offsetX = val;
      this.settings.offsetY = val;
      this.marginValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // White logo toggle
    this.whiteCheckbox?.addEventListener("change", () => {
      this.settings.useWhite = this.whiteCheckbox.checked;
      this.onSettingsChange({ ...this.settings });
    });

    // Shadow toggle & sliders
    this.shadowCheckbox?.addEventListener("change", () => {
      this.settings.shadow.enabled = this.shadowCheckbox.checked;
      const body = this.container.querySelector("#logo-shadow-body");
      body?.classList.toggle("hidden", !this.settings.shadow.enabled);
      this.onSettingsChange({ ...this.settings });
    });

    this.shadowBlurInput?.addEventListener("input", () => {
      const val = parseInt(this.shadowBlurInput.value, 10);
      this.settings.shadow.blur = val;
      this.shadowBlurValEl.textContent = `${val}px`;
      this.onSettingsChange({ ...this.settings });
    });

    this.shadowOpacityInput?.addEventListener("input", () => {
      const val = parseInt(this.shadowOpacityInput.value, 10);
      this.settings.shadow.opacity = val / 100;
      this.shadowOpacityValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // Reset button
    this.container.querySelector("#btn-reset-logo")?.addEventListener("click", () => {
      this.reset();
    });
  }

  public setFreePosition(xPercent: number, yPercent: number, notify = true): void {
    const wasFree = Boolean(this.settings.freePosition);
    this.settings.freePosition = { xPercent, yPercent };

    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((b) => b.classList.remove("active"));

    const hintEl = this.container.querySelector(".free-pos-badge-row .control-hint");
    if (wasFree && hintEl) {
      hintEl.textContent = `Custom position: (${xPercent}%, ${yPercent}%)`;
    } else {
      this.render();
      this.bindEvents();
    }

    if (notify) {
      this.onSettingsChange({ ...this.settings });
    }
  }

  public reset(): void {
    this.settings = {
      ...DEFAULT_NORMALLOGO_SETTINGS,
      shadow: { ...DEFAULT_NORMALLOGO_SETTINGS.shadow },
    };
    this.render();
    this.bindEvents();
    this.onSettingsChange({ ...this.settings });
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
