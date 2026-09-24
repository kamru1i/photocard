import type { BadgePosition, FrameStyleId, PhotoCardSettings } from "../types/index.ts";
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
  private strokeInput!: HTMLInputElement;
  private strokeValEl!: HTMLElement;
  private whiteCheckbox!: HTMLInputElement;
  private shadowCheckbox!: HTMLInputElement;
  private shadowBlurInput!: HTMLInputElement;
  private shadowBlurValEl!: HTMLElement;
  private shadowOpacityInput!: HTMLInputElement;
  private shadowOpacityValEl!: HTMLElement;

  private logoRotationInput!: HTMLInputElement;
  private logoRotationValEl!: HTMLElement;
  private reviewRotationInput!: HTMLInputElement;
  private reviewRotationValEl!: HTMLElement;

  constructor(options: PhotoCardControlsOptions) {
    this.container = options.containerElement;
    this.settings = { ...options.initialSettings };
    this.onSettingsChange = options.onSettingsChange;

    this.render();
    this.bindEvents();
  }

  private renderFrameCard(style: (typeof FRAME_STYLES)[number]): string {
    const isActive = this.settings.frameStyle === style.id;
    const isMain = style.id === "delivery-update" || style.id === "customer-review";
    return `
      <button 
        type="button" 
        role="radio" 
        aria-checked="${isActive ? "true" : "false"}"
        class="frame-style-card ${isActive ? "active" : ""} ${isMain ? "main-official" : ""}" 
        data-frame="${style.id}"
        id="frame-card-${style.id}"
      >
        <div class="frame-card-header">
          <span class="frame-card-radio"></span>
          <span class="color-dot" style="background-color: ${style.primaryColor};"></span>
          <span class="frame-card-title">${style.name}</span>
          ${isMain ? `<span class="badge-official">Official</span>` : ""}
        </div>
        <p class="frame-card-desc">${style.description}</p>
      </button>
    `;
  }

  private render(): void {
    const isCustomerReview = this.settings.frameStyle.startsWith("customer-review");
    const isFrame = this.settings.frameStyle !== "none";

    this.container.innerHTML = `
      <div class="control-section photocard-section" id="photocard-controls-panel">
        <div class="section-title">
          <span>PhotoCard Frame &amp; Badges</span>
          <button type="button" class="btn-text-sm" id="btn-reset-photocard" title="Reset to None">Reset</button>
        </div>

        <!-- Frame Design Selector -->
        <div class="control-group">
          <label class="control-name">Frame Template</label>
          <div class="frame-style-grid" role="radiogroup" aria-label="Frame Styles">
            <div class="frame-category-header">Official Formats &amp; Clean</div>
            ${FRAME_STYLES.filter((s) => s.id === "none" || s.id === "delivery-update" || s.id === "customer-review")
              .map((s) => this.renderFrameCard(s))
              .join("")}

            <div class="frame-category-header">Delivery Update Variations</div>
            ${FRAME_STYLES.filter((s) => s.id.startsWith("delivery-") && s.id !== "delivery-update")
              .map((s) => this.renderFrameCard(s))
              .join("")}

            <div class="frame-category-header">Customer Review Variations</div>
            ${FRAME_STYLES.filter((s) => s.id.startsWith("customer-review-"))
              .map((s) => this.renderFrameCard(s))
              .join("")}

            <div class="frame-category-header">Border &amp; Accent Styles</div>
            ${FRAME_STYLES.filter((s) => s.category === "minimal")
              .map((s) => this.renderFrameCard(s))
              .join("")}
          </div>
        </div>

        <!-- Badge Box Placement (Visible for all card frames) -->
        <div class="control-group ${isFrame ? "" : "hidden"}" id="badge-placement-group">
          <div class="control-header">
            <label class="control-name">Badge Box Placement</label>
            <div style="display: flex; gap: 8px; align-items: center;">
              <span class="control-hint">Drag freely on canvas</span>
              <button type="button" class="btn-text-sm" id="btn-reset-badge-pos" title="Reset dragged badge boxes to perimeter">Snap Perimeter</button>
            </div>
          </div>
          <div class="badge-placement-grid" role="group" aria-label="Badge Placement">
            <button 
              type="button" 
              class="pos-btn badge-pos-btn ${this.settings.badgePosition === "top-middle" ? "active" : ""}" 
              data-pos="top-middle"
              id="pos-top-middle"
            >
              ⬆️ Top Middle
            </button>
            <button 
              type="button" 
              class="pos-btn badge-pos-btn ${this.settings.badgePosition === "bottom-middle" ? "active" : ""}" 
              data-pos="bottom-middle"
              id="pos-bottom-middle"
            >
              ⬇️ Bottom Middle
            </button>
            <button 
              type="button" 
              class="pos-btn badge-pos-btn ${this.settings.badgePosition === "left-middle" ? "active" : ""}" 
              data-pos="left-middle"
              id="pos-left-middle"
            >
              ⬅️ Left Center
            </button>
            <button 
              type="button" 
              class="pos-btn badge-pos-btn ${this.settings.badgePosition === "right-middle" ? "active" : ""}" 
              data-pos="right-middle"
              id="pos-right-middle"
            >
              ➡️ Right Center
            </button>
          </div>

          <!-- Secondary Corner Positions -->
          <div class="placement-grid secondary-corners" role="group" aria-label="Corner Placements">
            <button 
              type="button" 
              class="pos-btn ${this.settings.badgePosition === "left-top" ? "active" : ""}" 
              data-pos="left-top"
              id="pos-left-top"
            >
              Top Left
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.badgePosition === "right-top" ? "active" : ""}" 
              data-pos="right-top"
              id="pos-right-top"
            >
              Top Right
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.badgePosition === "left-bottom" ? "active" : ""}" 
              data-pos="left-bottom"
              id="pos-left-bottom"
            >
              Bottom Left
            </button>
            <button 
              type="button" 
              class="pos-btn ${this.settings.badgePosition === "right-bottom" ? "active" : ""}" 
              data-pos="right-bottom"
              id="pos-right-bottom"
            >
              Bottom Right
            </button>
          </div>

          <!-- Customer Review Position Swap -->
          <div class="swap-action-container ${isCustomerReview ? "" : "hidden"}" id="swap-action-container">
            <button type="button" class="btn-secondary w-full" id="btn-swap-badges">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M7 16V4M7 4L3 8M7 4L11 8M17 8v12M17 20l4-4M17 20l-4-4"/>
              </svg>
              <span>Swap Logo &amp; Review Badges</span>
            </button>
          </div>
        </div>

        <!-- Badge Box Rotation Controls (Logo & Customer Review) -->
        <div class="control-section sub-section ${isFrame ? "" : "hidden"}" id="badge-rotation-group">
          <div class="control-header" style="margin-bottom: 6px;">
            <label class="control-name" style="font-size: 0.82rem; font-weight: 700; color: #fff;">Badge Box Rotation</label>
            <span class="control-hint">Rotate for vertical or custom alignment</span>
          </div>

          <!-- Logo Badge Rotation -->
          <div class="control-group">
            <div class="control-header">
              <label for="slider-logo-rotation" class="control-name">Logo Box Angle</label>
              <span class="control-val" id="val-logo-rotation">${this.settings.logoRotation}°</span>
            </div>
            <div class="rotation-presets" role="group" aria-label="Logo Rotation Presets">
              <button type="button" class="rot-btn logo-rot-btn ${this.settings.logoRotation === 0 ? "active" : ""}" data-rot="0">0°</button>
              <button type="button" class="rot-btn logo-rot-btn ${this.settings.logoRotation === 90 ? "active" : ""}" data-rot="90">90°</button>
              <button type="button" class="rot-btn logo-rot-btn ${this.settings.logoRotation === 180 ? "active" : ""}" data-rot="180">180°</button>
              <button type="button" class="rot-btn logo-rot-btn ${this.settings.logoRotation === 270 ? "active" : ""}" data-rot="270">270°</button>
            </div>
            <input
              type="range"
              id="slider-logo-rotation"
              min="0"
              max="360"
              step="1"
              value="${this.settings.logoRotation}"
              class="range-slider"
              aria-label="Logo Badge Rotation"
            />
          </div>

          <!-- Customer Review Badge Rotation -->
          <div class="control-group ${isCustomerReview ? "" : "hidden"}" id="review-rotation-sub">
            <div class="control-header">
              <label for="slider-review-rotation" class="control-name">Customer Review Box Angle</label>
              <span class="control-val" id="val-review-rotation">${this.settings.reviewRotation}°</span>
            </div>
            <div class="rotation-presets" role="group" aria-label="Customer Review Rotation Presets">
              <button type="button" class="rot-btn review-rot-btn ${this.settings.reviewRotation === 0 ? "active" : ""}" data-rot="0">0°</button>
              <button type="button" class="rot-btn review-rot-btn ${this.settings.reviewRotation === 90 ? "active" : ""}" data-rot="90">90°</button>
              <button type="button" class="rot-btn review-rot-btn ${this.settings.reviewRotation === 180 ? "active" : ""}" data-rot="180">180°</button>
              <button type="button" class="rot-btn review-rot-btn ${this.settings.reviewRotation === 270 ? "active" : ""}" data-rot="270">270°</button>
            </div>
            <input
              type="range"
              id="slider-review-rotation"
              min="0"
              max="360"
              step="1"
              value="${this.settings.reviewRotation}"
              class="range-slider"
              aria-label="Customer Review Badge Rotation"
            />
          </div>
        </div>

        <!-- Frame Size, Margin & Edge Control -->
        <div class="control-section sub-section ${isFrame ? "" : "hidden"}" id="frame-sizing-group">
          <div class="control-header" style="margin-bottom: 8px;">
            <label class="control-name" style="font-size: 0.82rem; font-weight: 700; color: #fff;">Frame Size &amp; Edge Distance</label>
            <span class="control-hint">Resize frame away from edge</span>
          </div>

          <!-- Frame Margin / Edge Distance -->
          <div class="control-group">
            <div class="control-header">
              <label for="slider-pc-margin" class="control-name">Distance from Photo Edge</label>
              <span class="control-val" id="val-pc-margin">${this.settings.frameMargin.toFixed(1)}%</span>
            </div>
            <input 
              type="range" 
              id="slider-pc-margin" 
              min="1.0" 
              max="12.0" 
              step="0.5" 
              value="${this.settings.frameMargin}" 
              class="range-slider"
              aria-label="Distance from Photo Edge"
            />
            <span class="control-hint">Increase to pull frame and badges away from photo edges</span>
          </div>

          <!-- Frame Border Thickness -->
          <div class="control-group">
            <div class="control-header">
              <label for="slider-pc-stroke" class="control-name">Frame Border Thickness</label>
              <span class="control-val" id="val-pc-stroke">${this.settings.frameStrokeWidth.toFixed(1)}×</span>
            </div>
            <input 
              type="range" 
              id="slider-pc-stroke" 
              min="0.5" 
              max="2.5" 
              step="0.1" 
              value="${this.settings.frameStrokeWidth}" 
              class="range-slider"
              aria-label="Frame Border Thickness"
            />
          </div>
        </div>

        <!-- Logo / Badge Scale -->
        <div class="control-group ${isFrame ? "" : "hidden"}" id="logo-scale-group">
          <div class="control-header">
            <label for="slider-pc-logo-size" class="control-name">Logo / Badge Scale</label>
            <span class="control-val" id="val-pc-logo-size">${Math.round(this.settings.logoScale * 100)}%</span>
          </div>
          <input 
            type="range" 
            id="slider-pc-logo-size" 
            min="16" 
            max="45" 
            step="1" 
            value="${Math.round(this.settings.logoScale * 100)}" 
            class="range-slider"
            aria-label="Logo Scale"
          />
          <span class="control-hint">Proportionally scale badge capsule to prevent edge collision</span>
        </div>

        <!-- Drop Shadow Controls -->
        <div class="control-section sub-section ${isFrame ? "" : "hidden"}" id="logo-shadow-group">
          <div class="control-group checkbox-group">
            <label class="checkbox-label" for="chk-pc-shadow">
              <input type="checkbox" id="chk-pc-shadow" ${this.settings.shadow.enabled ? "checked" : ""} />
              <span>Add Shadow for Better Visibility</span>
            </label>
          </div>

          <div class="shadow-controls-body ${this.settings.shadow.enabled ? "" : "hidden"}" id="pc-shadow-body">
            <!-- Shadow Blur -->
            <div class="control-group">
              <div class="control-header">
                <label for="slider-pc-shadow-blur" class="control-name">Shadow Blur</label>
                <span class="control-val" id="val-pc-shadow-blur">${this.settings.shadow.blur}px</span>
              </div>
              <input 
                type="range" 
                id="slider-pc-shadow-blur" 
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
                <label for="slider-pc-shadow-opacity" class="control-name">Shadow Intensity</label>
                <span class="control-val" id="val-pc-shadow-opacity">${Math.round(this.settings.shadow.opacity * 100)}%</span>
              </div>
              <input 
                type="range" 
                id="slider-pc-shadow-opacity" 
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
        <div class="control-group checkbox-group ${isFrame ? "" : "hidden"}" id="white-logo-group">
          <label class="checkbox-label" for="chk-pc-logo-white">
            <input type="checkbox" id="chk-pc-logo-white" ${this.settings.useWhiteLogo ? "checked" : ""} />
            <span>Use White Logo (for dark background)</span>
          </label>
        </div>
      </div>
    `;

    this.scaleInput = this.container.querySelector("#slider-pc-logo-size") as HTMLInputElement;
    this.scaleValEl = this.container.querySelector("#val-pc-logo-size") as HTMLElement;
    this.marginInput = this.container.querySelector("#slider-pc-margin") as HTMLInputElement;
    this.marginValEl = this.container.querySelector("#val-pc-margin") as HTMLElement;
    this.strokeInput = this.container.querySelector("#slider-pc-stroke") as HTMLInputElement;
    this.strokeValEl = this.container.querySelector("#val-pc-stroke") as HTMLElement;
    this.whiteCheckbox = this.container.querySelector("#chk-pc-logo-white") as HTMLInputElement;
    this.shadowCheckbox = this.container.querySelector("#chk-pc-shadow") as HTMLInputElement;
    this.shadowBlurInput = this.container.querySelector("#slider-pc-shadow-blur") as HTMLInputElement;
    this.shadowBlurValEl = this.container.querySelector("#val-pc-shadow-blur") as HTMLElement;
    this.shadowOpacityInput = this.container.querySelector("#slider-pc-shadow-opacity") as HTMLInputElement;
    this.shadowOpacityValEl = this.container.querySelector("#val-pc-shadow-opacity") as HTMLElement;
    this.logoRotationInput = this.container.querySelector("#slider-logo-rotation") as HTMLInputElement;
    this.logoRotationValEl = this.container.querySelector("#val-logo-rotation") as HTMLElement;
    this.reviewRotationInput = this.container.querySelector("#slider-review-rotation") as HTMLInputElement;
    this.reviewRotationValEl = this.container.querySelector("#val-review-rotation") as HTMLElement;
  }

  private updateRotationUIFields(): void {
    if (this.logoRotationInput && this.logoRotationValEl) {
      this.logoRotationInput.value = this.settings.logoRotation.toString();
      this.logoRotationValEl.textContent = `${this.settings.logoRotation}°`;
    }
    if (this.reviewRotationInput && this.reviewRotationValEl) {
      this.reviewRotationInput.value = this.settings.reviewRotation.toString();
      this.reviewRotationValEl.textContent = `${this.settings.reviewRotation}°`;
    }
    this.container.querySelectorAll(".logo-rot-btn").forEach((btn) => {
      const r = parseInt(btn.getAttribute("data-rot") || "0", 10);
      btn.classList.toggle("active", r === this.settings.logoRotation);
    });
    this.container.querySelectorAll(".review-rot-btn").forEach((btn) => {
      const r = parseInt(btn.getAttribute("data-rot") || "0", 10);
      btn.classList.toggle("active", r === this.settings.reviewRotation);
    });
  }

  private bindEvents(): void {
    // Frame style selection cards
    const frameCards = this.container.querySelectorAll(".frame-style-card");
    frameCards.forEach((card) => {
      card.addEventListener("click", () => {
        const frameId = card.getAttribute("data-frame") as FrameStyleId;
        if (frameId) {
          this.settings.frameStyle = frameId;
          this.settings.logoFreePos = null;
          this.settings.reviewFreePos = null;
          frameCards.forEach((c) => {
            const isMatch = c.getAttribute("data-frame") === frameId;
            c.classList.toggle("active", isMatch);
            c.setAttribute("aria-checked", isMatch ? "true" : "false");
          });

          const isCustomerReview = frameId.startsWith("customer-review");
          const isFrame = frameId !== "none";

          this.container.querySelector("#badge-placement-group")?.classList.toggle("hidden", !isFrame);
          this.container.querySelector("#badge-rotation-group")?.classList.toggle("hidden", !isFrame);
          this.container.querySelector("#review-rotation-sub")?.classList.toggle("hidden", !isCustomerReview);
          this.container.querySelector("#swap-action-container")?.classList.toggle("hidden", !isCustomerReview);
          this.container.querySelector("#frame-sizing-group")?.classList.toggle("hidden", !isFrame);
          this.container.querySelector("#logo-scale-group")?.classList.toggle("hidden", !isFrame);
          this.container.querySelector("#logo-shadow-group")?.classList.toggle("hidden", !isFrame);
          this.container.querySelector("#white-logo-group")?.classList.toggle("hidden", !isFrame);

          this.onSettingsChange({ ...this.settings });
        }
      });
    });

    // Badge placement buttons
    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const pos = btn.getAttribute("data-pos") as BadgePosition;
        if (pos) {
          this.settings.logoFreePos = null;
          this.settings.reviewFreePos = null;
          this.setBadgePosition(pos);
        }
      });
    });

    // Logo rotation preset buttons & slider
    this.container.querySelectorAll(".logo-rot-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rot = parseInt(btn.getAttribute("data-rot") || "0", 10);
        this.settings.logoRotation = rot;
        this.updateRotationUIFields();
        this.onSettingsChange({ ...this.settings });
      });
    });

    this.logoRotationInput?.addEventListener("input", () => {
      const val = parseInt(this.logoRotationInput.value, 10);
      this.settings.logoRotation = val;
      this.updateRotationUIFields();
      this.onSettingsChange({ ...this.settings });
    });

    // Review rotation preset buttons & slider
    this.container.querySelectorAll(".review-rot-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rot = parseInt(btn.getAttribute("data-rot") || "0", 10);
        this.settings.reviewRotation = rot;
        this.updateRotationUIFields();
        this.onSettingsChange({ ...this.settings });
      });
    });

    this.reviewRotationInput?.addEventListener("input", () => {
      const val = parseInt(this.reviewRotationInput.value, 10);
      this.settings.reviewRotation = val;
      this.updateRotationUIFields();
      this.onSettingsChange({ ...this.settings });
    });

    // Customer Review swap button
    this.container.querySelector("#btn-swap-badges")?.addEventListener("click", () => {
      this.settings.customerReviewSwap = !this.settings.customerReviewSwap;
      this.settings.logoFreePos = null;
      this.settings.reviewFreePos = null;
      this.onSettingsChange({ ...this.settings });
    });

    // Reset badge position to perimeter
    this.container.querySelector("#btn-reset-badge-pos")?.addEventListener("click", () => {
      this.settings.logoFreePos = null;
      this.settings.reviewFreePos = null;
      this.onSettingsChange({ ...this.settings });
    });

    // Scale slider
    this.scaleInput?.addEventListener("input", () => {
      const val = parseInt(this.scaleInput.value, 10);
      this.settings.logoScale = val / 100;
      this.scaleValEl.textContent = `${val}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // Margin slider (Distance from photo edge)
    this.marginInput?.addEventListener("input", () => {
      const val = parseFloat(this.marginInput.value);
      this.settings.frameMargin = val;
      this.settings.logoOffsetX = val;
      this.settings.logoOffsetY = val;
      this.marginValEl.textContent = `${val.toFixed(1)}%`;
      this.onSettingsChange({ ...this.settings });
    });

    // Frame stroke thickness slider
    this.strokeInput?.addEventListener("input", () => {
      const val = parseFloat(this.strokeInput.value);
      this.settings.frameStrokeWidth = val;
      this.strokeValEl.textContent = `${val.toFixed(1)}×`;
      this.onSettingsChange({ ...this.settings });
    });

    // White logo toggle
    this.whiteCheckbox?.addEventListener("change", () => {
      this.settings.useWhiteLogo = this.whiteCheckbox.checked;
      this.onSettingsChange({ ...this.settings });
    });

    // Shadow toggle & sliders
    this.shadowCheckbox?.addEventListener("change", () => {
      this.settings.shadow.enabled = this.shadowCheckbox.checked;
      const body = this.container.querySelector("#pc-shadow-body");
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
    this.container.querySelector("#btn-reset-photocard")?.addEventListener("click", () => {
      this.reset();
    });
  }

  public setBadgePosition(pos: BadgePosition, notify = true): void {
    this.settings.badgePosition = pos;
    this.settings.logoPlacement = pos;
    this.settings.logoFreePos = null;
    this.settings.reviewFreePos = null;

    // Auto-orient badge angles when selecting vertical left/right borders vs horizontal borders
    if (pos === "left-middle") {
      this.settings.logoRotation = 270;
      this.settings.reviewRotation = 90;
    } else if (pos === "right-middle") {
      this.settings.logoRotation = 90;
      this.settings.reviewRotation = 270;
    } else {
      this.settings.logoRotation = 0;
      this.settings.reviewRotation = 0;
    }
    this.updateRotationUIFields();

    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-pos") === pos));
    if (notify) {
      this.onSettingsChange({ ...this.settings });
    }
  }

  public reset(): void {
    this.settings = {
      ...DEFAULT_PHOTOCARD_SETTINGS,
      shadow: { ...DEFAULT_PHOTOCARD_SETTINGS.shadow },
      logoFreePos: null,
      reviewFreePos: null,
      logoRotation: 0,
      reviewRotation: 0,
    };

    if (this.scaleInput) {
      this.scaleInput.value = Math.round(DEFAULT_PHOTOCARD_SETTINGS.logoScale * 100).toString();
      this.scaleValEl.textContent = `${Math.round(DEFAULT_PHOTOCARD_SETTINGS.logoScale * 100)}%`;
    }
    if (this.marginInput) {
      this.marginInput.value = DEFAULT_PHOTOCARD_SETTINGS.frameMargin.toString();
      this.marginValEl.textContent = `${DEFAULT_PHOTOCARD_SETTINGS.frameMargin.toFixed(1)}%`;
    }
    if (this.strokeInput) {
      this.strokeInput.value = DEFAULT_PHOTOCARD_SETTINGS.frameStrokeWidth.toString();
      this.strokeValEl.textContent = `${DEFAULT_PHOTOCARD_SETTINGS.frameStrokeWidth.toFixed(1)}×`;
    }
    if (this.whiteCheckbox) {
      this.whiteCheckbox.checked = DEFAULT_PHOTOCARD_SETTINGS.useWhiteLogo;
    }
    if (this.shadowCheckbox) {
      this.shadowCheckbox.checked = DEFAULT_PHOTOCARD_SETTINGS.shadow.enabled;
    }
    this.updateRotationUIFields();

    const frameCards = this.container.querySelectorAll(".frame-style-card");
    frameCards.forEach((c) => {
      const isMatch = c.getAttribute("data-frame") === DEFAULT_PHOTOCARD_SETTINGS.frameStyle;
      c.classList.toggle("active", isMatch);
      c.setAttribute("aria-checked", isMatch ? "true" : "false");
    });

    const posBtns = this.container.querySelectorAll(".pos-btn");
    posBtns.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-pos") === DEFAULT_PHOTOCARD_SETTINGS.badgePosition);
    });

    this.container.querySelector("#badge-placement-group")?.classList.add("hidden");
    this.container.querySelector("#badge-rotation-group")?.classList.add("hidden");
    this.container.querySelector("#review-rotation-sub")?.classList.add("hidden");
    this.container.querySelector("#swap-action-container")?.classList.add("hidden");
    this.container.querySelector("#frame-sizing-group")?.classList.add("hidden");
    this.container.querySelector("#logo-scale-group")?.classList.add("hidden");
    this.container.querySelector("#logo-shadow-group")?.classList.add("hidden");
    this.container.querySelector("#white-logo-group")?.classList.add("hidden");
    this.container.querySelector("#pc-shadow-body")?.classList.add("hidden");

    this.onSettingsChange({ ...this.settings });
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
