import type {
  BadgePosition,
  FrameStyleId,
  LogoAsset,
  LogoFreePosition,
  PhotoCardSettings,
} from "../types/index.ts";
import {
  BRAND_ACCENT_SWATCHES,
  DEFAULT_PHOTOCARD_SETTINGS,
  FRAME_STYLES,
  REVIEW_BADGE_QUICK_TEXTS,
} from "../config/frame-styles.ts";
import { renderFrameMiniSvg } from "./frame-thumbnails.ts";
import { icons } from "./icons.ts";

export type FrameFilterCategory = "all" | "official" | "delivery" | "review" | "minimal";

export interface PhotoCardControlsOptions {
  containerElement: HTMLElement;
  initialSettings: PhotoCardSettings;
  onSettingsChange: (settings: PhotoCardSettings, coalesceKey?: string) => void;
  onCustomLogoUpload?: (file: File) => void;
  onCustomLogoClear?: () => void;
}

function updateRangeFill(input: HTMLInputElement | null): void {
  if (!input) return;
  const min = parseFloat(input.min || "0");
  const max = parseFloat(input.max || "100");
  const val = parseFloat(input.value || "0");
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  input.style.setProperty("--fill-start", "0%");
  input.style.setProperty("--fill-end", `${Math.max(0, Math.min(100, pct))}%`);
}

function matchesCategory(styleId: FrameStyleId, category: FrameFilterCategory): boolean {
  if (category === "all") return true;
  if (category === "official") {
    return styleId === "none" || styleId === "delivery-update" || styleId === "customer-review";
  }
  if (category === "delivery") {
    return styleId.startsWith("delivery-");
  }
  if (category === "review") {
    return styleId.startsWith("customer-review");
  }
  return !styleId.startsWith("delivery-") && !styleId.startsWith("customer-review") && styleId !== "none";
}

export class PhotoCardControls {
  private container: HTMLElement;
  private settings: PhotoCardSettings;
  private customLogo: LogoAsset | null = null;
  private activeFilter: FrameFilterCategory = "all";
  private onSettingsChange: (settings: PhotoCardSettings, coalesceKey?: string) => void;
  private onCustomLogoUpload?: (file: File) => void;
  private onCustomLogoClear?: () => void;
  private abortController = new AbortController();

  private frameGridEl!: HTMLElement;
  private customLogoInput!: HTMLInputElement;
  private customLogoToggleLabel!: HTMLElement;
  private customLogoCheckbox!: HTMLInputElement;
  private customLogoClearBtn!: HTMLButtonElement;
  private customLogoStatusEl!: HTMLElement;
  private accentColorInput!: HTMLInputElement;
  private accentResetBtn!: HTMLButtonElement;
  private reviewTextInput!: HTMLInputElement;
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
    this.settings = this.cloneSettings(options.initialSettings);
    this.onSettingsChange = options.onSettingsChange;
    this.onCustomLogoUpload = options.onCustomLogoUpload;
    this.onCustomLogoClear = options.onCustomLogoClear;

    this.render();
    this.bindEvents();
    this.syncUI();
  }

  private cloneSettings(source: PhotoCardSettings): PhotoCardSettings {
    return {
      ...source,
      shadow: { ...source.shadow },
      logoFreePos: source.logoFreePos ? { ...source.logoFreePos } : null,
      reviewFreePos: source.reviewFreePos ? { ...source.reviewFreePos } : null,
    };
  }

  private emitChange(coalesceKey?: string): void {
    this.onSettingsChange(this.cloneSettings(this.settings), coalesceKey);
  }

  public destroy(): void {
    this.abortController.abort();
  }

  public setLogoFreePosition(pos: LogoFreePosition | null): void {
    this.settings.logoFreePos = pos ? { ...pos } : null;
  }

  public setReviewFreePosition(pos: LogoFreePosition | null): void {
    this.settings.reviewFreePos = pos ? { ...pos } : null;
  }

  public setCustomLogo(logo: LogoAsset | null): void {
    this.customLogo = logo;
    this.syncCustomLogoUI();
  }

  public setSettings(settings: PhotoCardSettings, customLogo?: LogoAsset | null): void {
    this.settings = this.cloneSettings(settings);
    if (customLogo !== undefined) {
      this.customLogo = customLogo;
    }
    this.syncUI();
    this.refreshFrameGrid();
  }

  private renderFrameCard(style: (typeof FRAME_STYLES)[number]): string {
    const isActive = this.settings.frameStyle === style.id;
    const isMain = style.id === "delivery-update" || style.id === "customer-review";
    const shortName = style.name
      .replace("Delivery Update ", "")
      .replace("Customer Review ", "")
      .replace("(", "")
      .replace(")", "")
      .trim();
    const displayName =
      style.id === "delivery-update"
        ? "Delivery Official"
        : style.id === "customer-review"
          ? "Review Official"
          : style.id === "none"
            ? "None (Clean)"
            : style.category === "variations"
              ? `${style.id.startsWith("customer-review") ? "Review" : "Delivery"} · ${shortName}`
              : style.name;

    return `
      <button
        type="button"
        role="radio"
        aria-checked="${isActive ? "true" : "false"}"
        class="frame-thumb-card ${isActive ? "active" : ""} ${isMain ? "main-official" : ""}"
        data-frame="${style.id}"
        id="frame-card-${style.id}"
        title="${style.description}"
      >
        <div class="frame-thumb-preview">
          ${renderFrameMiniSvg(style, this.settings.customAccentColor)}
        </div>
        <div class="frame-thumb-meta">
          <span class="frame-thumb-name">${displayName}</span>
          ${isMain ? `<span class="thumb-official-pill">Official</span>` : style.primaryColor ? `<span class="color-dot" style="background-color: ${this.settings.customAccentColor || style.primaryColor};"></span>` : ""}
        </div>
      </button>
    `;
  }

  private renderFrameGridHtml(): string {
    return FRAME_STYLES.filter((s) => matchesCategory(s.id, this.activeFilter))
      .map((s) => this.renderFrameCard(s))
      .join("");
  }

  private render(): void {
    const hasCustomLogo = Boolean(this.customLogo?.loaded);

    this.container.innerHTML = `
      <div class="control-section photocard-section" id="photocard-controls-panel">
        <div class="section-title">
          <span>Frame Template</span>
          <button type="button" class="btn-text-sm" id="btn-reset-photocard" title="Reset frame & badges to None">Reset</button>
        </div>

        <!-- Category Filter Pills -->
        <div class="filter-pills" role="tablist" aria-label="Frame Category Filter">
          <button type="button" class="filter-pill active" data-filter="all">All</button>
          <button type="button" class="filter-pill" data-filter="official">Official</button>
          <button type="button" class="filter-pill" data-filter="delivery">Delivery</button>
          <button type="button" class="filter-pill" data-filter="review">Review</button>
          <button type="button" class="filter-pill" data-filter="minimal">Minimal</button>
        </div>

        <!-- 2-Column Visual Thumbnail Grid -->
        <div class="frame-thumb-grid" id="frame-thumb-grid" role="radiogroup" aria-label="Frame Styles">
          ${this.renderFrameGridHtml()}
        </div>

        <!-- Custom Brand Support (Accent Color, Custom Logo, Custom Badge Text) -->
        <div class="control-section sub-section" id="custom-brand-group">
          <div class="control-header">
            <label class="control-name sub-heading">${icons.palette(14)} <span>Brand Studio</span></label>
            <button type="button" class="btn-text-sm hidden" id="btn-reset-accent">Default Color</button>
          </div>

          <!-- Frame Accent Color Picker -->
          <div class="control-group">
            <span class="control-hint-block">Frame &amp; badge accent color</span>
            <div class="swatch-row" role="group" aria-label="Brand Accent Colors">
              ${BRAND_ACCENT_SWATCHES.map(
                (sw) => `
                  <button
                    type="button"
                    class="color-swatch-btn"
                    data-color="${sw.color}"
                    title="${sw.label}"
                    aria-label="${sw.label}"
                    style="background-color: ${sw.color};"
                  ></button>
                `
              ).join("")}
              <label class="color-picker-wrap" title="Pick custom color">
                <input type="color" id="input-accent-color" value="${this.settings.customAccentColor || "#00C853"}" aria-label="Custom accent color" />
              </label>
            </div>
          </div>

          <!-- Custom Logo Upload -->
          <div class="control-group">
            <div class="custom-logo-row">
              <button type="button" class="btn-secondary btn-sm" id="btn-upload-custom-logo">
                ${icons.upload(13)} <span>Upload Brand Logo</span>
              </button>
              <button type="button" class="btn-text-sm danger-text hidden" id="btn-clear-custom-logo">Use Biqolpo</button>
              <input type="file" id="input-custom-logo" accept="image/png,image/svg+xml,image/webp,image/jpeg" class="hidden" />
            </div>
            <span class="control-hint-block" id="pc-custom-logo-status">Using default Biqolpo logo</span>
            <label class="checkbox-label ${hasCustomLogo ? "" : "hidden"}" id="pc-use-custom-logo-wrap" for="chk-pc-use-custom-logo">
              <input type="checkbox" id="chk-pc-use-custom-logo" ${this.settings.useCustomLogo ? "checked" : ""} />
              <span>Display uploaded custom logo</span>
            </label>
          </div>

          <!-- Custom Badge Text (Customer Review frames) -->
          <div class="control-group hidden" id="review-badge-text-group">
            <label for="input-review-badge-text" class="control-name">Badge Text</label>
            <input
              type="text"
              id="input-review-badge-text"
              class="studio-input"
              maxlength="28"
              placeholder="Customer Review"
              value="${this.escapeAttr(this.settings.reviewBadgeText)}"
            />
            <div class="quick-chip-row">
              ${REVIEW_BADGE_QUICK_TEXTS.map(
                (t) => `<button type="button" class="quick-chip" data-badge-text="${this.escapeAttr(t)}">${t}</button>`
              ).join("")}
            </div>
          </div>
        </div>

        <!-- Badge Box Placement (Visible for all active frames) -->
        <div class="control-group hidden" id="badge-placement-group">
          <div class="control-header">
            <label class="control-name">Badge Placement</label>
            <button type="button" class="btn-text-sm" id="btn-reset-badge-pos" title="Reset dragged badge boxes to perimeter">Snap Perimeter</button>
          </div>
          <div class="badge-placement-grid" role="group" aria-label="Badge Placement">
            <button type="button" class="pos-btn badge-pos-btn" data-pos="top-middle" id="pos-top-middle">
              ${icons.arrowUp(13)} <span>Top Mid</span>
            </button>
            <button type="button" class="pos-btn badge-pos-btn" data-pos="bottom-middle" id="pos-bottom-middle">
              ${icons.arrowDown(13)} <span>Bottom Mid</span>
            </button>
            <button type="button" class="pos-btn badge-pos-btn" data-pos="left-middle" id="pos-left-middle">
              ${icons.arrowLeft(13)} <span>Left Center</span>
            </button>
            <button type="button" class="pos-btn badge-pos-btn" data-pos="right-middle" id="pos-right-middle">
              ${icons.arrowRight(13)} <span>Right Center</span>
            </button>
          </div>

          <div class="placement-grid secondary-corners" role="group" aria-label="Corner Placements">
            <button type="button" class="pos-btn" data-pos="left-top" id="pos-left-top">TL</button>
            <button type="button" class="pos-btn" data-pos="right-top" id="pos-right-top">TR</button>
            <button type="button" class="pos-btn" data-pos="left-bottom" id="pos-left-bottom">BL</button>
            <button type="button" class="pos-btn" data-pos="right-bottom" id="pos-right-bottom">BR</button>
          </div>

          <div class="swap-action-container hidden" id="swap-action-container">
            <button type="button" class="btn-secondary w-full" id="btn-swap-badges">
              ${icons.swap(15)} <span>Swap Logo &amp; Review Badges</span>
            </button>
          </div>
        </div>

        <!-- Badge Box Rotation Controls -->
        <div class="control-section sub-section hidden" id="badge-rotation-group">
          <div class="control-header">
            <label class="control-name sub-heading">Badge Rotation</label>
            <span class="control-hint">Drag freely or rotate</span>
          </div>

          <div class="control-group">
            <div class="control-header">
              <label for="slider-logo-rotation" class="control-name">Logo Box Angle</label>
              <span class="control-val" id="val-logo-rotation">${this.settings.logoRotation}°</span>
            </div>
            <div class="rotation-presets" role="group" aria-label="Logo Rotation Presets">
              <button type="button" class="rot-btn logo-rot-btn" data-rot="0">0°</button>
              <button type="button" class="rot-btn logo-rot-btn" data-rot="90">90°</button>
              <button type="button" class="rot-btn logo-rot-btn" data-rot="180">180°</button>
              <button type="button" class="rot-btn logo-rot-btn" data-rot="270">270°</button>
            </div>
            <input type="range" id="slider-logo-rotation" min="0" max="360" step="1" value="${this.settings.logoRotation}" class="range-slider" aria-label="Logo Badge Rotation" />
          </div>

          <div class="control-group hidden" id="review-rotation-sub">
            <div class="control-header">
              <label for="slider-review-rotation" class="control-name">Badge Box Angle</label>
              <span class="control-val" id="val-review-rotation">${this.settings.reviewRotation}°</span>
            </div>
            <div class="rotation-presets" role="group" aria-label="Review Rotation Presets">
              <button type="button" class="rot-btn review-rot-btn" data-rot="0">0°</button>
              <button type="button" class="rot-btn review-rot-btn" data-rot="90">90°</button>
              <button type="button" class="rot-btn review-rot-btn" data-rot="180">180°</button>
              <button type="button" class="rot-btn review-rot-btn" data-rot="270">270°</button>
            </div>
            <input type="range" id="slider-review-rotation" min="0" max="360" step="1" value="${this.settings.reviewRotation}" class="range-slider" aria-label="Review Badge Rotation" />
          </div>
        </div>

        <!-- Frame Size, Margin & Scale -->
        <div class="control-section sub-section hidden" id="frame-sizing-group">
          <div class="control-group">
            <div class="control-header">
              <label for="slider-pc-margin" class="control-name">Edge Distance</label>
              <span class="control-val" id="val-pc-margin">${this.settings.frameMargin.toFixed(1)}%</span>
            </div>
            <input type="range" id="slider-pc-margin" min="1.0" max="12.0" step="0.5" value="${this.settings.frameMargin}" class="range-slider" aria-label="Distance from Photo Edge" />
          </div>

          <div class="control-group">
            <div class="control-header">
              <label for="slider-pc-stroke" class="control-name">Border Thickness</label>
              <span class="control-val" id="val-pc-stroke">${this.settings.frameStrokeWidth.toFixed(1)}×</span>
            </div>
            <input type="range" id="slider-pc-stroke" min="0.5" max="2.5" step="0.1" value="${this.settings.frameStrokeWidth}" class="range-slider" aria-label="Frame Border Thickness" />
          </div>

          <div class="control-group" id="logo-scale-group">
            <div class="control-header">
              <label for="slider-pc-logo-size" class="control-name">Badge Scale</label>
              <span class="control-val" id="val-pc-logo-size">${Math.round(this.settings.logoScale * 100)}%</span>
            </div>
            <input type="range" id="slider-pc-logo-size" min="16" max="45" step="1" value="${Math.round(this.settings.logoScale * 100)}" class="range-slider" aria-label="Logo Scale" />
          </div>
        </div>

        <!-- Shadow & White Variant -->
        <div class="control-section sub-section hidden" id="logo-shadow-group">
          <div class="control-group checkbox-group">
            <label class="checkbox-label" for="chk-pc-shadow">
              <input type="checkbox" id="chk-pc-shadow" ${this.settings.shadow.enabled ? "checked" : ""} />
              <span>Enable Badge Drop Shadow</span>
            </label>
          </div>

          <div class="shadow-controls-body hidden" id="pc-shadow-body">
            <div class="control-group">
              <div class="control-header">
                <label for="slider-pc-shadow-blur" class="control-name">Shadow Blur</label>
                <span class="control-val" id="val-pc-shadow-blur">${this.settings.shadow.blur}px</span>
              </div>
              <input type="range" id="slider-pc-shadow-blur" min="0" max="40" step="1" value="${this.settings.shadow.blur}" class="range-slider" />
            </div>

            <div class="control-group">
              <div class="control-header">
                <label for="slider-pc-shadow-opacity" class="control-name">Shadow Intensity</label>
                <span class="control-val" id="val-pc-shadow-opacity">${Math.round(this.settings.shadow.opacity * 100)}%</span>
              </div>
              <input type="range" id="slider-pc-shadow-opacity" min="10" max="100" step="5" value="${Math.round(this.settings.shadow.opacity * 100)}" class="range-slider" />
            </div>
          </div>

          <div class="control-group checkbox-group" id="white-logo-group" style="margin-top: 4px;">
            <label class="checkbox-label" for="chk-pc-logo-white">
              <input type="checkbox" id="chk-pc-logo-white" ${this.settings.useWhiteLogo ? "checked" : ""} />
              <span>Dark Capsule / White Logo</span>
            </label>
          </div>
        </div>
      </div>
    `;

    this.frameGridEl = this.container.querySelector("#frame-thumb-grid") as HTMLElement;
    this.customLogoInput = this.container.querySelector("#input-custom-logo") as HTMLInputElement;
    this.customLogoToggleLabel = this.container.querySelector("#pc-use-custom-logo-wrap") as HTMLElement;
    this.customLogoCheckbox = this.container.querySelector("#chk-pc-use-custom-logo") as HTMLInputElement;
    this.customLogoClearBtn = this.container.querySelector("#btn-clear-custom-logo") as HTMLButtonElement;
    this.customLogoStatusEl = this.container.querySelector("#pc-custom-logo-status") as HTMLElement;
    this.accentColorInput = this.container.querySelector("#input-accent-color") as HTMLInputElement;
    this.accentResetBtn = this.container.querySelector("#btn-reset-accent") as HTMLButtonElement;
    this.reviewTextInput = this.container.querySelector("#input-review-badge-text") as HTMLInputElement;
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

  private escapeAttr(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  private refreshFrameGrid(): void {
    if (!this.frameGridEl) return;
    this.frameGridEl.innerHTML = this.renderFrameGridHtml();
    this.bindFrameCards();
  }

  private bindFrameCards(): void {
    const { signal } = this.abortController;
    const frameCards = this.container.querySelectorAll(".frame-thumb-card");
    frameCards.forEach((card) => {
      card.addEventListener(
        "click",
        () => {
          const frameId = card.getAttribute("data-frame") as FrameStyleId;
          if (!frameId) return;
          this.settings.frameStyle = frameId;
          this.settings.logoFreePos = null;
          this.settings.reviewFreePos = null;
          this.syncUI();
          this.emitChange();
        },
        { signal }
      );
    });
  }

  private syncCustomLogoUI(): void {
    const hasCustom = Boolean(this.customLogo?.loaded && this.customLogo.bitmap);
    this.customLogoToggleLabel?.classList.toggle("hidden", !hasCustom);
    this.customLogoClearBtn?.classList.toggle("hidden", !hasCustom);
    if (this.customLogoCheckbox) {
      this.customLogoCheckbox.checked = hasCustom && this.settings.useCustomLogo;
    }
    if (this.customLogoStatusEl) {
      this.customLogoStatusEl.textContent = hasCustom
        ? `Custom logo: ${this.customLogo?.name || "Uploaded"}`
        : "Using default Biqolpo logo";
    }
  }

  private updateRotationUIFields(): void {
    if (this.logoRotationInput && this.logoRotationValEl) {
      this.logoRotationInput.value = this.settings.logoRotation.toString();
      this.logoRotationValEl.textContent = `${this.settings.logoRotation}°`;
      updateRangeFill(this.logoRotationInput);
    }
    if (this.reviewRotationInput && this.reviewRotationValEl) {
      this.reviewRotationInput.value = this.settings.reviewRotation.toString();
      this.reviewRotationValEl.textContent = `${this.settings.reviewRotation}°`;
      updateRangeFill(this.reviewRotationInput);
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

  private syncUI(): void {
    const frameId = this.settings.frameStyle;
    const isFrame = frameId !== "none";
    const isCustomerReview = frameId.startsWith("customer-review");

    this.container.querySelectorAll(".frame-thumb-card").forEach((c) => {
      const isMatch = c.getAttribute("data-frame") === frameId;
      c.classList.toggle("active", isMatch);
      c.setAttribute("aria-checked", isMatch ? "true" : "false");
    });

    this.container.querySelectorAll(".pos-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-pos") === this.settings.badgePosition);
    });

    this.container.querySelector("#badge-placement-group")?.classList.toggle("hidden", !isFrame);
    this.container.querySelector("#badge-rotation-group")?.classList.toggle("hidden", !isFrame);
    this.container.querySelector("#review-rotation-sub")?.classList.toggle("hidden", !isCustomerReview);
    this.container.querySelector("#swap-action-container")?.classList.toggle("hidden", !isCustomerReview);
    this.container.querySelector("#review-badge-text-group")?.classList.toggle("hidden", !isCustomerReview);
    this.container.querySelector("#frame-sizing-group")?.classList.toggle("hidden", !isFrame);
    this.container.querySelector("#logo-shadow-group")?.classList.toggle("hidden", !isFrame);
    this.container.querySelector("#pc-shadow-body")?.classList.toggle("hidden", !this.settings.shadow.enabled);

    // Accent swatches
    const activeAccent = this.settings.customAccentColor?.toUpperCase() || null;
    this.container.querySelectorAll(".color-swatch-btn").forEach((btn) => {
      const sw = (btn.getAttribute("data-color") || "").toUpperCase();
      btn.classList.toggle("active", Boolean(activeAccent && sw === activeAccent));
    });
    this.accentResetBtn?.classList.toggle("hidden", !this.settings.customAccentColor);
    if (this.accentColorInput && this.settings.customAccentColor) {
      this.accentColorInput.value = this.settings.customAccentColor;
    }

    if (this.reviewTextInput && this.reviewTextInput.value !== this.settings.reviewBadgeText) {
      this.reviewTextInput.value = this.settings.reviewBadgeText;
    }
    this.container.querySelectorAll(".quick-chip").forEach((chip) => {
      chip.classList.toggle(
        "active",
        chip.getAttribute("data-badge-text") === this.settings.reviewBadgeText
      );
    });

    if (this.scaleInput) {
      this.scaleInput.value = Math.round(this.settings.logoScale * 100).toString();
      this.scaleValEl.textContent = `${Math.round(this.settings.logoScale * 100)}%`;
      updateRangeFill(this.scaleInput);
    }
    if (this.marginInput) {
      this.marginInput.value = this.settings.frameMargin.toString();
      this.marginValEl.textContent = `${this.settings.frameMargin.toFixed(1)}%`;
      updateRangeFill(this.marginInput);
    }
    if (this.strokeInput) {
      this.strokeInput.value = this.settings.frameStrokeWidth.toString();
      this.strokeValEl.textContent = `${this.settings.frameStrokeWidth.toFixed(1)}×`;
      updateRangeFill(this.strokeInput);
    }
    if (this.whiteCheckbox) {
      this.whiteCheckbox.checked = this.settings.useWhiteLogo;
    }
    if (this.shadowCheckbox) {
      this.shadowCheckbox.checked = this.settings.shadow.enabled;
    }
    if (this.shadowBlurInput) {
      this.shadowBlurInput.value = this.settings.shadow.blur.toString();
      this.shadowBlurValEl.textContent = `${this.settings.shadow.blur}px`;
      updateRangeFill(this.shadowBlurInput);
    }
    if (this.shadowOpacityInput) {
      const opacityPct = Math.round(this.settings.shadow.opacity * 100);
      this.shadowOpacityInput.value = opacityPct.toString();
      this.shadowOpacityValEl.textContent = `${opacityPct}%`;
      updateRangeFill(this.shadowOpacityInput);
    }

    this.updateRotationUIFields();
    this.syncCustomLogoUI();
  }

  private bindEvents(): void {
    this.abortController.abort();
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    // Filter pills
    this.container.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener(
        "click",
        () => {
          const filter = pill.getAttribute("data-filter") as FrameFilterCategory;
          if (!filter) return;
          this.activeFilter = filter;
          this.container.querySelectorAll(".filter-pill").forEach((p) => {
            p.classList.toggle("active", p.getAttribute("data-filter") === filter);
          });
          this.refreshFrameGrid();
        },
        { signal }
      );
    });

    this.bindFrameCards();

    // Accent swatches & custom color picker
    this.container.querySelectorAll(".color-swatch-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const color = btn.getAttribute("data-color");
          if (!color) return;
          this.settings.customAccentColor = color;
          this.syncUI();
          this.refreshFrameGrid();
          this.emitChange();
        },
        { signal }
      );
    });

    this.accentColorInput?.addEventListener(
      "input",
      () => {
        this.settings.customAccentColor = this.accentColorInput.value;
        this.syncUI();
        this.refreshFrameGrid();
        this.emitChange("accent-color");
      },
      { signal }
    );

    this.accentResetBtn?.addEventListener(
      "click",
      () => {
        this.settings.customAccentColor = null;
        this.syncUI();
        this.refreshFrameGrid();
        this.emitChange();
      },
      { signal }
    );

    // Custom logo upload & clear
    this.container.querySelector("#btn-upload-custom-logo")?.addEventListener(
      "click",
      () => this.customLogoInput?.click(),
      { signal }
    );

    this.customLogoInput?.addEventListener(
      "change",
      () => {
        const file = this.customLogoInput.files?.[0];
        if (file) {
          this.onCustomLogoUpload?.(file);
        }
        this.customLogoInput.value = "";
      },
      { signal }
    );

    this.customLogoCheckbox?.addEventListener(
      "change",
      () => {
        this.settings.useCustomLogo = this.customLogoCheckbox.checked;
        this.emitChange();
      },
      { signal }
    );

    this.customLogoClearBtn?.addEventListener(
      "click",
      () => {
        this.onCustomLogoClear?.();
      },
      { signal }
    );

    // Custom badge text input & quick chips
    this.reviewTextInput?.addEventListener(
      "input",
      () => {
        this.settings.reviewBadgeText = this.reviewTextInput.value;
        this.container.querySelectorAll(".quick-chip").forEach((chip) => {
          chip.classList.toggle(
            "active",
            chip.getAttribute("data-badge-text") === this.settings.reviewBadgeText
          );
        });
        this.emitChange("badge-text");
      },
      { signal }
    );

    this.container.querySelectorAll(".quick-chip").forEach((chip) => {
      chip.addEventListener(
        "click",
        () => {
          const text = chip.getAttribute("data-badge-text") ?? "Customer Review";
          this.settings.reviewBadgeText = text;
          this.syncUI();
          this.emitChange();
        },
        { signal }
      );
    });

    // Badge placement buttons
    this.container.querySelectorAll(".pos-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const pos = btn.getAttribute("data-pos") as BadgePosition;
          if (pos) {
            this.settings.logoFreePos = null;
            this.settings.reviewFreePos = null;
            this.setBadgePosition(pos);
          }
        },
        { signal }
      );
    });

    // Rotation presets & sliders
    this.container.querySelectorAll(".logo-rot-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          this.settings.logoRotation = parseInt(btn.getAttribute("data-rot") || "0", 10);
          this.updateRotationUIFields();
          this.emitChange();
        },
        { signal }
      );
    });

    this.logoRotationInput?.addEventListener(
      "input",
      () => {
        this.settings.logoRotation = parseInt(this.logoRotationInput.value, 10);
        this.updateRotationUIFields();
        this.emitChange("logo-rotation");
      },
      { signal }
    );

    this.container.querySelectorAll(".review-rot-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          this.settings.reviewRotation = parseInt(btn.getAttribute("data-rot") || "0", 10);
          this.updateRotationUIFields();
          this.emitChange();
        },
        { signal }
      );
    });

    this.reviewRotationInput?.addEventListener(
      "input",
      () => {
        this.settings.reviewRotation = parseInt(this.reviewRotationInput.value, 10);
        this.updateRotationUIFields();
        this.emitChange("review-rotation");
      },
      { signal }
    );

    // Swap badges (including rotations)
    this.container.querySelector("#btn-swap-badges")?.addEventListener(
      "click",
      () => {
        this.settings.customerReviewSwap = !this.settings.customerReviewSwap;
        this.settings.logoFreePos = null;
        this.settings.reviewFreePos = null;
        [this.settings.logoRotation, this.settings.reviewRotation] = [
          this.settings.reviewRotation,
          this.settings.logoRotation,
        ];
        this.updateRotationUIFields();
        this.emitChange();
      },
      { signal }
    );

    // Snap perimeter
    this.container.querySelector("#btn-reset-badge-pos")?.addEventListener(
      "click",
      () => {
        this.settings.logoFreePos = null;
        this.settings.reviewFreePos = null;
        this.emitChange();
      },
      { signal }
    );

    // Scale, margin, stroke sliders
    this.scaleInput?.addEventListener(
      "input",
      () => {
        const val = parseInt(this.scaleInput.value, 10);
        this.settings.logoScale = val / 100;
        this.scaleValEl.textContent = `${val}%`;
        updateRangeFill(this.scaleInput);
        this.emitChange("pc-scale");
      },
      { signal }
    );

    this.marginInput?.addEventListener(
      "input",
      () => {
        const val = parseFloat(this.marginInput.value);
        this.settings.frameMargin = val;
        this.settings.logoOffsetX = val;
        this.settings.logoOffsetY = val;
        this.marginValEl.textContent = `${val.toFixed(1)}%`;
        updateRangeFill(this.marginInput);
        this.emitChange("pc-margin");
      },
      { signal }
    );

    this.strokeInput?.addEventListener(
      "input",
      () => {
        const val = parseFloat(this.strokeInput.value);
        this.settings.frameStrokeWidth = val;
        this.strokeValEl.textContent = `${val.toFixed(1)}×`;
        updateRangeFill(this.strokeInput);
        this.emitChange("pc-stroke");
      },
      { signal }
    );

    this.whiteCheckbox?.addEventListener(
      "change",
      () => {
        this.settings.useWhiteLogo = this.whiteCheckbox.checked;
        this.emitChange();
      },
      { signal }
    );

    this.shadowCheckbox?.addEventListener(
      "change",
      () => {
        this.settings.shadow.enabled = this.shadowCheckbox.checked;
        this.container.querySelector("#pc-shadow-body")?.classList.toggle("hidden", !this.settings.shadow.enabled);
        this.emitChange();
      },
      { signal }
    );

    this.shadowBlurInput?.addEventListener(
      "input",
      () => {
        const val = parseInt(this.shadowBlurInput.value, 10);
        this.settings.shadow.blur = val;
        this.shadowBlurValEl.textContent = `${val}px`;
        updateRangeFill(this.shadowBlurInput);
        this.emitChange("pc-shadow-blur");
      },
      { signal }
    );

    this.shadowOpacityInput?.addEventListener(
      "input",
      () => {
        const val = parseInt(this.shadowOpacityInput.value, 10);
        this.settings.shadow.opacity = val / 100;
        this.shadowOpacityValEl.textContent = `${val}%`;
        updateRangeFill(this.shadowOpacityInput);
        this.emitChange("pc-shadow-opacity");
      },
      { signal }
    );

    this.container.querySelector("#btn-reset-photocard")?.addEventListener(
      "click",
      () => {
        this.reset();
      },
      { signal }
    );
  }

  public setBadgePosition(pos: BadgePosition, notify = true): void {
    this.settings.badgePosition = pos;
    this.settings.logoPlacement = pos;
    this.settings.logoFreePos = null;
    this.settings.reviewFreePos = null;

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
    this.syncUI();
    if (notify) {
      this.emitChange();
    }
  }

  public reset(): void {
    this.settings = this.cloneSettings(DEFAULT_PHOTOCARD_SETTINGS);
    this.syncUI();
    this.refreshFrameGrid();
    this.emitChange();
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
