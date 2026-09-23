import type { LogoSide, NormalLogoSettings } from "../types/index.ts";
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

  constructor(options: LogoControlsOptions) {
    this.container = options.containerElement;
    this.settings = { ...options.initialSettings };
    this.onSettingsChange = options.onSettingsChange;

    this.render();
    this.bindEvents();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="control-section logo-section" id="logo-controls-panel">
        <div class="section-title">
          <span>Biqolpo Logo on Photo</span>
          <button type="button" class="btn-text-sm" id="btn-reset-logo" title="Reset Logo Placement">Reset</button>
        </div>

        <!-- Corner Selector -->
        <div class="control-group">
          <label class="control-name">Placement Corner</label>
          <div class="segmented-control" role="group" aria-label="Logo Horizontal Side">
            <button 
              type="button" 
              class="seg-btn ${this.settings.placement === "left" || this.settings.placement === "left-bottom" ? "active" : ""}" 
              data-side="left"
              id="seg-logo-left"
            >
              Bottom Left
            </button>
            <button 
              type="button" 
              class="seg-btn ${this.settings.placement === "right" || this.settings.placement === "right-bottom" ? "active" : ""}" 
              data-side="right"
              id="seg-logo-right"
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
          <div class="slider-ticks">
            <span>10%</span>
            <span>26% (Default)</span>
            <span>50%</span>
          </div>
        </div>

        <!-- Margin Offset Slider -->
        <div class="control-group">
          <div class="control-header">
            <label for="slider-logo-margin" class="control-name">Photo Margin</label>
            <span class="control-val" id="val-logo-margin">${this.settings.offsetX}%</span>
          </div>
          <input 
            type="range" 
            id="slider-logo-margin" 
            min="1.5" 
            max="8.0" 
            step="0.5" 
            value="${this.settings.offsetX}" 
            class="range-slider"
            aria-label="Photo Margin"
          />
          <div class="slider-ticks">
            <span>1.5%</span>
            <span>3.5% (Default)</span>
            <span>8%</span>
          </div>
        </div>

        <!-- White Logo Variant Toggle -->
        <div class="control-group checkbox-group">
          <label class="checkbox-label" for="chk-logo-white">
            <input type="checkbox" id="chk-logo-white" ${this.settings.useWhite ? "checked" : ""} />
            <span>Use White Logo (for dark or colored photos)</span>
          </label>
        </div>
      </div>
    `;

    this.scaleInput = this.container.querySelector("#slider-logo-size") as HTMLInputElement;
    this.scaleValEl = this.container.querySelector("#val-logo-size") as HTMLElement;
    this.marginInput = this.container.querySelector("#slider-logo-margin") as HTMLInputElement;
    this.marginValEl = this.container.querySelector("#val-logo-margin") as HTMLElement;
    this.whiteCheckbox = this.container.querySelector("#chk-logo-white") as HTMLInputElement;
  }

  private bindEvents(): void {
    // Side buttons
    const sideBtns = this.container.querySelectorAll(".seg-btn");
    sideBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const side = btn.getAttribute("data-side") as LogoSide;
        if (side) {
          this.settings.placement = side;
          sideBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-side") === side));
          this.onSettingsChange({ ...this.settings });
        }
      });
    });

    // Scale slider
    this.scaleInput.addEventListener("input", () => {
      const val = parseInt(this.scaleInput.value, 10);
      this.settings.logoScale = val / 100;
      this.scaleValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // Margin slider
    this.marginInput.addEventListener("input", () => {
      const val = parseFloat(this.marginInput.value);
      this.settings.offsetX = val;
      this.settings.offsetY = val;
      this.marginValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // White logo toggle
    this.whiteCheckbox.addEventListener("change", () => {
      this.settings.useWhite = this.whiteCheckbox.checked;
      this.onSettingsChange({ ...this.settings });
    });

    // Reset button
    this.container.querySelector("#btn-reset-logo")?.addEventListener("click", () => {
      this.reset();
    });
  }

  public reset(): void {
    this.settings = { ...DEFAULT_NORMALLOGO_SETTINGS };
    this.scaleInput.value = Math.round(DEFAULT_NORMALLOGO_SETTINGS.logoScale * 100).toString();
    this.scaleValEl.textContent = `${Math.round(DEFAULT_NORMALLOGO_SETTINGS.logoScale * 100)}%`;
    this.marginInput.value = DEFAULT_NORMALLOGO_SETTINGS.offsetX.toString();
    this.marginValEl.textContent = `${DEFAULT_NORMALLOGO_SETTINGS.offsetX}%`;
    this.whiteCheckbox.checked = DEFAULT_NORMALLOGO_SETTINGS.useWhite;

    const sideBtns = this.container.querySelectorAll(".seg-btn");
    sideBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-side") === DEFAULT_NORMALLOGO_SETTINGS.placement));

    this.onSettingsChange({ ...this.settings });
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
