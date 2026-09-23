import type { FrameStyleId, LogoPlacement, PhotoCardSettings } from "../types/index.ts";
import { DEFAULT_PHOTOCARD_SETTINGS, FRAME_STYLES } from "../config/frame-styles.ts";

export interface PhotoCardControlsOptions {
  containerElement: HTMLElement;
  initialSettings: PhotoCardSettings;
  onSettingsChange: (settings: PhotoCardSettings) => void;
}

export class PhotoCardControls {
  private container: HTMLElement;
  private settings: PhotoCardSettings;
  private onSettingsChange: (settings: PhotoCardSettings) => void;

  private scaleInput!: HTMLInputElement;
  private scaleValEl!: HTMLElement;
  private marginInput!: HTMLInputElement;
  private marginValEl!: HTMLElement;
  private whiteCheckbox!: HTMLInputElement;

  constructor(options: PhotoCardControlsOptions) {
    this.container = options.containerElement;
    this.settings = { ...options.initialSettings };
    this.onSettingsChange = options.onSettingsChange;

    this.render();
    this.bindEvents();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="control-section photocard-section" id="photocard-controls-panel">
        <div class="section-title">
          <span>PhotoCard Frame &amp; Branding</span>
          <button type="button" class="btn-text-sm" id="btn-reset-photocard" title="Reset Frame Style">Reset</button>
        </div>

        <!-- Frame Design Selector -->
        <div class="control-group">
          <label class="control-name">Dynamic Frame Design</label>
          <div class="frame-style-grid" role="radiogroup" aria-label="Frame Styles">
            ${FRAME_STYLES.map(
              (style) => `
              <button 
                type="button" 
                role="radio" 
                aria-checked="${this.settings.frameStyle === style.id ? "true" : "false"}"
                class="frame-style-card ${this.settings.frameStyle === style.id ? "active" : ""}" 
                data-frame="${style.id}"
                id="frame-card-${style.id}"
              >
                <div class="frame-card-header">
                  <span class="frame-card-radio"></span>
                  <span class="frame-card-title">${style.name}</span>
                </div>
                <p class="frame-card-desc">${style.description}</p>
              </button>
            `
            ).join("")}
          </div>
        </div>

        <!-- Logo Placement Grid -->
        <div class="control-group">
          <label class="control-name">Biqolpo Logo Placement</label>
          <div class="placement-grid" role="group" aria-label="Logo Position">
            <button 
              type="button" 
              class="pos-btn ${this.settings.logoPlacement === "left-top" ? "active" : ""}" 
              data-pos="left-top"
              id="pos-left-top"
            >
              Top Left
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.logoPlacement === "center-top" ? "active" : ""}" 
              data-pos="center-top"
              id="pos-center-top"
            >
              Top Center
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.logoPlacement === "right-top" ? "active" : ""}" 
              data-pos="right-top"
              id="pos-right-top"
            >
              Top Right
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.logoPlacement === "left-bottom" ? "active" : ""}" 
              data-pos="left-bottom"
              id="pos-left-bottom"
            >
              Bottom Left
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.logoPlacement === "center-bottom" ? "active" : ""}" 
              data-pos="center-bottom"
              id="pos-center-bottom"
            >
              Bottom Center
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.logoPlacement === "right-bottom" ? "active" : ""}" 
              data-pos="right-bottom"
              id="pos-right-bottom"
            >
              Bottom Right
            </button>
          </div>
        </div>

        <!-- Logo Size Slider -->
        <div class="control-group">
          <div class="control-header">
            <label for="slider-pc-logo-size" class="control-name">Logo Size</label>
            <span class="control-val" id="val-pc-logo-size">${Math.round(this.settings.logoScale * 100)}%</span>
          </div>
          <input 
            type="range" 
            id="slider-pc-logo-size" 
            min="12" 
            max="45" 
            step="1" 
            value="${Math.round(this.settings.logoScale * 100)}" 
            class="range-slider"
            aria-label="Logo Proportional Size"
          />
          <div class="slider-ticks">
            <span>12%</span>
            <span>26% (Default)</span>
            <span>45%</span>
          </div>
        </div>

        <!-- Margin Offset Slider -->
        <div class="control-group">
          <div class="control-header">
            <label for="slider-pc-margin" class="control-name">Frame Margin</label>
            <span class="control-val" id="val-pc-margin">${this.settings.logoOffsetX}%</span>
          </div>
          <input 
            type="range" 
            id="slider-pc-margin" 
            min="1.5" 
            max="8.0" 
            step="0.5" 
            value="${this.settings.logoOffsetX}" 
            class="range-slider"
            aria-label="Frame Margin Offset"
          />
          <div class="slider-ticks">
            <span>1.5%</span>
            <span>3.5% (Default)</span>
            <span>8%</span>
          </div>
        </div>

        <!-- White Logo Variant Toggle -->
        <div class="control-group checkbox-group">
          <label class="checkbox-label" for="chk-pc-logo-white">
            <input type="checkbox" id="chk-pc-logo-white" ${this.settings.useWhiteLogo ? "checked" : ""} />
            <span>Use White Logo (for dark or colored photos)</span>
          </label>
        </div>
      </div>
    `;

    this.scaleInput = this.container.querySelector("#slider-pc-logo-size") as HTMLInputElement;
    this.scaleValEl = this.container.querySelector("#val-pc-logo-size") as HTMLElement;
    this.marginInput = this.container.querySelector("#slider-pc-margin") as HTMLInputElement;
    this.marginValEl = this.container.querySelector("#val-pc-margin") as HTMLElement;
    this.whiteCheckbox = this.container.querySelector("#chk-pc-logo-white") as HTMLInputElement;
  }

  private bindEvents(): void {
    // Frame style selection cards
    const frameCards = this.container.querySelectorAll(".frame-style-card");
    frameCards.forEach((card) => {
      card.addEventListener("click", () => {
        const frameId = card.getAttribute("data-frame") as FrameStyleId;
        if (frameId && frameId !== this.settings.frameStyle) {
          this.settings.frameStyle = frameId;
          frameCards.forEach((c) => {
            const isMatch = c.getAttribute("data-frame") === frameId;
            c.classList.toggle("active", isMatch);
            c.setAttribute("aria-checked", isMatch ? "true" : "false");
          });
          this.onSettingsChange({ ...this.settings });
        }
      });
    });

    // Placement grid buttons
    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const pos = btn.getAttribute("data-pos") as LogoPlacement;
        if (pos) {
          this.settings.logoPlacement = pos;
          posBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-pos") === pos));
          this.onSettingsChange({ ...this.settings });
        }
      });
    });

    // Logo size slider
    this.scaleInput.addEventListener("input", () => {
      const val = parseInt(this.scaleInput.value, 10);
      this.settings.logoScale = val / 100;
      this.scaleValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // Margin slider
    this.marginInput.addEventListener("input", () => {
      const val = parseFloat(this.marginInput.value);
      this.settings.logoOffsetX = val;
      this.settings.logoOffsetY = val;
      this.marginValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // White logo toggle
    this.whiteCheckbox.addEventListener("change", () => {
      this.settings.useWhiteLogo = this.whiteCheckbox.checked;
      this.onSettingsChange({ ...this.settings });
    });

    // Reset button
    this.container.querySelector("#btn-reset-photocard")?.addEventListener("click", () => {
      this.reset();
    });
  }

  public reset(): void {
    this.settings = { ...DEFAULT_PHOTOCARD_SETTINGS };
    this.scaleInput.value = Math.round(DEFAULT_PHOTOCARD_SETTINGS.logoScale * 100).toString();
    this.scaleValEl.textContent = `${Math.round(DEFAULT_PHOTOCARD_SETTINGS.logoScale * 100)}%`;
    this.marginInput.value = DEFAULT_PHOTOCARD_SETTINGS.logoOffsetX.toString();
    this.marginValEl.textContent = `${DEFAULT_PHOTOCARD_SETTINGS.logoOffsetX}%`;
    this.whiteCheckbox.checked = DEFAULT_PHOTOCARD_SETTINGS.useWhiteLogo;

    // Reset frame style selection
    const frameCards = this.container.querySelectorAll(".frame-style-card");
    frameCards.forEach((c) => {
      const isMatch = c.getAttribute("data-frame") === DEFAULT_PHOTOCARD_SETTINGS.frameStyle;
      c.classList.toggle("active", isMatch);
      c.setAttribute("aria-checked", isMatch ? "true" : "false");
    });

    // Reset placement
    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-pos") === DEFAULT_PHOTOCARD_SETTINGS.logoPlacement);
    });

    this.onSettingsChange({ ...this.settings });
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
