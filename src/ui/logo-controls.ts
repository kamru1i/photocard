import type { LogoConfig, LogoSide } from "../types/index.ts";
import { DEFAULT_LOGO } from "../config/assets.ts";

export interface LogoControlsOptions {
  containerElement: HTMLElement;
  initialConfig: LogoConfig;
  onLogoChange: (config: LogoConfig) => void;
}

export class LogoControls {
  private container: HTMLElement;
  private config: LogoConfig;
  private onLogoChange: (config: LogoConfig) => void;

  private scaleInput!: HTMLInputElement;
  private scaleValEl!: HTMLElement;
  private marginInput!: HTMLInputElement;
  private marginValEl!: HTMLElement;
  private whiteCheckbox!: HTMLInputElement;

  constructor(options: LogoControlsOptions) {
    this.container = options.containerElement;
    this.config = { ...options.initialConfig };
    this.onLogoChange = options.onLogoChange;

    this.render();
    this.bindEvents();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="control-section logo-section" id="logo-controls-panel">
        <div class="section-title">
          <span>Biqolpo Logo Settings</span>
          <button type="button" class="btn-text-sm" id="btn-reset-logo" title="Reset Logo Placement">Reset</button>
        </div>

        <!-- Corner Selector -->
        <div class="control-group">
          <label class="control-name">Placement Corner</label>
          <div class="segmented-control" role="group" aria-label="Logo Horizontal Side">
            <button 
              type="button" 
              class="seg-btn ${this.config.side === "left" ? "active" : ""}" 
              data-side="left"
              id="seg-logo-left"
            >
              Bottom Left
            </button>
            <button 
              type="button" 
              class="seg-btn ${this.config.side === "right" ? "active" : ""}" 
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
            <span class="control-val" id="val-logo-size">${Math.round(this.config.scale * 100)}%</span>
          </div>
          <input 
            type="range" 
            id="slider-logo-size" 
            min="10" 
            max="60" 
            step="1" 
            value="${Math.round(this.config.scale * 100)}" 
            class="range-slider"
            aria-label="Logo Size"
          />
          <div class="slider-ticks">
            <span>10%</span>
            <span>28% (Default)</span>
            <span>60%</span>
          </div>
        </div>

        <!-- Margin Offset Slider -->
        <div class="control-group">
          <div class="control-header">
            <label for="slider-logo-margin" class="control-name">Corner Margin</label>
            <span class="control-val" id="val-logo-margin">${this.config.offsetX}px</span>
          </div>
          <input 
            type="range" 
            id="slider-logo-margin" 
            min="10" 
            max="80" 
            step="2" 
            value="${this.config.offsetX}" 
            class="range-slider"
            aria-label="Corner Margin"
          />
        </div>

        <!-- White Logo Variant Toggle -->
        <div class="control-group checkbox-group">
          <label class="checkbox-label" for="chk-logo-white">
            <input type="checkbox" id="chk-logo-white" ${this.config.useWhite ? "checked" : ""} />
            <span>Use White Logo (for dark photos)</span>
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
          this.config.side = side;
          sideBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-side") === side));
          this.onLogoChange({ ...this.config });
        }
      });
    });

    // Scale slider
    this.scaleInput.addEventListener("input", () => {
      const val = parseInt(this.scaleInput.value, 10);
      this.config.scale = val / 100;
      this.scaleValEl.textContent = `${val}%`;
      this.onLogoChange({ ...this.config });
    });

    // Margin slider
    this.marginInput.addEventListener("input", () => {
      const val = parseInt(this.marginInput.value, 10);
      this.config.offsetX = val;
      this.config.offsetY = val;
      this.marginValEl.textContent = `${val}px`;
      this.onLogoChange({ ...this.config });
    });

    // White logo toggle
    this.whiteCheckbox.addEventListener("change", () => {
      this.config.useWhite = this.whiteCheckbox.checked;
      this.onLogoChange({ ...this.config });
    });

    // Reset button
    this.container.querySelector("#btn-reset-logo")?.addEventListener("click", () => {
      this.reset();
    });
  }

  public reset(): void {
    this.config = { ...DEFAULT_LOGO };
    this.scaleInput.value = Math.round(DEFAULT_LOGO.scale * 100).toString();
    this.scaleValEl.textContent = `${Math.round(DEFAULT_LOGO.scale * 100)}%`;
    this.marginInput.value = DEFAULT_LOGO.offsetX.toString();
    this.marginValEl.textContent = `${DEFAULT_LOGO.offsetX}px`;
    this.whiteCheckbox.checked = DEFAULT_LOGO.useWhite;

    const sideBtns = this.container.querySelectorAll(".seg-btn");
    sideBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-side") === DEFAULT_LOGO.side));

    this.onLogoChange({ ...this.config });
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
