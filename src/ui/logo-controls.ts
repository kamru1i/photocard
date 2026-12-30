import type { LogoAsset, LogoPlacement, LogoSide, NormalLogoSettings } from "../types/index.ts";
import { DEFAULT_NORMALLOGO_SETTINGS } from "../config/frame-styles.ts";
import { icons } from "./icons.ts";

export interface LogoControlsOptions {
  containerElement: HTMLElement;
  initialSettings: NormalLogoSettings;
  onSettingsChange: (settings: NormalLogoSettings, coalesceKey?: string) => void;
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

export class LogoControls {
  private container: HTMLElement;
  private settings: NormalLogoSettings;
  private customLogo: LogoAsset | null = null;
  private onSettingsChange: (settings: NormalLogoSettings, coalesceKey?: string) => void;
  private onCustomLogoUpload?: (file: File) => void;
  private onCustomLogoClear?: () => void;
  private abortController = new AbortController();

  private freePosRowEl!: HTMLElement;
  private freePosTextEl!: HTMLElement;
  private marginGroupEl!: HTMLElement;
  private shadowBodyEl!: HTMLElement;
  private customLogoInput!: HTMLInputElement;
  private customLogoToggleLabel!: HTMLElement;
  private customLogoCheckbox!: HTMLInputElement;
  private customLogoClearBtn!: HTMLButtonElement;
  private customLogoStatusEl!: HTMLElement;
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
    this.settings = this.cloneSettings(options.initialSettings);
    this.onSettingsChange = options.onSettingsChange;
    this.onCustomLogoUpload = options.onCustomLogoUpload;
    this.onCustomLogoClear = options.onCustomLogoClear;

    this.render();
    this.bindEvents();
    this.syncUI();
  }

  private cloneSettings(source: NormalLogoSettings): NormalLogoSettings {
    return {
      ...source,
      shadow: { ...source.shadow },
      freePosition: source.freePosition ? { ...source.freePosition } : null,
    };
  }

  private emitChange(coalesceKey?: string): void {
    this.onSettingsChange(this.cloneSettings(this.settings), coalesceKey);
  }

  public destroy(): void {
    this.abortController.abort();
  }

  public setCustomLogo(logo: LogoAsset | null): void {
    this.customLogo = logo;
    this.syncCustomLogoUI();
  }

  public setSettings(settings: NormalLogoSettings, customLogo?: LogoAsset | null): void {
    this.settings = this.cloneSettings(settings);
    if (customLogo !== undefined) {
      this.customLogo = customLogo;
    }
    this.syncUI();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="control-section logo-section" id="logo-controls-panel">
        <div class="section-title">
          <span>Logo Placement</span>
          <button type="button" class="btn-text-sm" id="btn-reset-logo" title="Reset Logo Placement">Reset</button>
        </div>

        <div class="drag-hint-banner">
          ${icons.move(15)}
          <span>Drag logo anywhere on the canvas — snaps gently to center!</span>
        </div>

        <!-- Custom Logo Upload -->
        <div class="control-section sub-section">
          <div class="custom-logo-row">
            <button type="button" class="btn-secondary btn-sm" id="btn-nl-upload-custom-logo">
              ${icons.upload(13)} <span>Upload Custom Logo</span>
            </button>
            <button type="button" class="btn-text-sm danger-text hidden" id="btn-nl-clear-custom-logo">Use Biqolpo</button>
            <input type="file" id="input-nl-custom-logo" accept="image/png,image/svg+xml,image/webp,image/jpeg" class="hidden" />
          </div>
          <span class="control-hint-block" id="nl-custom-logo-status">Using default Biqolpo logo</span>
          <label class="checkbox-label hidden" id="nl-use-custom-logo-wrap" for="chk-nl-use-custom-logo">
            <input type="checkbox" id="chk-nl-use-custom-logo" />
            <span>Display uploaded custom logo</span>
          </label>
        </div>

        <div class="free-pos-badge-row hidden" id="free-pos-badge-row">
          <span class="control-hint" id="free-pos-text"></span>
          <button type="button" class="btn-text-sm" id="btn-snap-preset">Snap to Corner</button>
        </div>

        <div class="control-group">
          <label class="control-name">Placement Presets</label>
          <div class="placement-grid" role="group" aria-label="Logo Position Presets">
            <button type="button" class="pos-btn" data-pos="left-top" id="seg-logo-top-left">Top Left</button>
            <button type="button" class="pos-btn" data-pos="top-middle" id="seg-logo-top-middle">Top Mid</button>
            <button type="button" class="pos-btn" data-pos="right-top" id="seg-logo-top-right">Top Right</button>
            <button type="button" class="pos-btn" data-pos="left-bottom" id="seg-logo-bottom-left">Bot Left</button>
            <button type="button" class="pos-btn" data-pos="bottom-middle" id="seg-logo-bottom-middle">Bot Mid</button>
            <button type="button" class="pos-btn" data-pos="right-bottom" id="seg-logo-bottom-right">Bot Right</button>
          </div>
        </div>

        <div class="control-group">
          <div class="control-header">
            <label for="slider-logo-size" class="control-name">Logo Size</label>
            <span class="control-val" id="val-logo-size">${Math.round(this.settings.logoScale * 100)}%</span>
          </div>
          <input type="range" id="slider-logo-size" min="10" max="50" step="1" value="${Math.round(this.settings.logoScale * 100)}" class="range-slider" aria-label="Logo Size" />
        </div>

        <div class="control-group" id="logo-margin-group">
          <div class="control-header">
            <label for="slider-logo-margin" class="control-name">Corner Margin</label>
            <span class="control-val" id="val-logo-margin">${this.settings.offsetX}%</span>
          </div>
          <input type="range" id="slider-logo-margin" min="1.0" max="8.0" step="0.5" value="${this.settings.offsetX}" class="range-slider" aria-label="Corner Margin" />
        </div>

        <div class="control-section sub-section">
          <div class="control-group checkbox-group">
            <label class="checkbox-label" for="chk-logo-shadow">
              <input type="checkbox" id="chk-logo-shadow" ${this.settings.shadow.enabled ? "checked" : ""} />
              <span>Enable Drop Shadow</span>
            </label>
          </div>

          <div class="shadow-controls-body hidden" id="logo-shadow-body">
            <div class="control-group">
              <div class="control-header">
                <label for="slider-logo-shadow-blur" class="control-name">Shadow Blur</label>
                <span class="control-val" id="val-logo-shadow-blur">${this.settings.shadow.blur}px</span>
              </div>
              <input type="range" id="slider-logo-shadow-blur" min="0" max="40" step="1" value="${this.settings.shadow.blur}" class="range-slider" />
            </div>

            <div class="control-group">
              <div class="control-header">
                <label for="slider-logo-shadow-opacity" class="control-name">Shadow Intensity</label>
                <span class="control-val" id="val-logo-shadow-opacity">${Math.round(this.settings.shadow.opacity * 100)}%</span>
              </div>
              <input type="range" id="slider-logo-shadow-opacity" min="10" max="100" step="5" value="${Math.round(this.settings.shadow.opacity * 100)}" class="range-slider" />
            </div>
          </div>

          <div class="control-group checkbox-group" style="margin-top: 4px;">
            <label class="checkbox-label" for="chk-logo-white">
              <input type="checkbox" id="chk-logo-white" ${this.settings.useWhite ? "checked" : ""} />
              <span>Use White Logo (for dark backgrounds)</span>
            </label>
          </div>
        </div>
      </div>
    `;

    this.freePosRowEl = this.container.querySelector("#free-pos-badge-row") as HTMLElement;
    this.freePosTextEl = this.container.querySelector("#free-pos-text") as HTMLElement;
    this.marginGroupEl = this.container.querySelector("#logo-margin-group") as HTMLElement;
    this.shadowBodyEl = this.container.querySelector("#logo-shadow-body") as HTMLElement;
    this.customLogoInput = this.container.querySelector("#input-nl-custom-logo") as HTMLInputElement;
    this.customLogoToggleLabel = this.container.querySelector("#nl-use-custom-logo-wrap") as HTMLElement;
    this.customLogoCheckbox = this.container.querySelector("#chk-nl-use-custom-logo") as HTMLInputElement;
    this.customLogoClearBtn = this.container.querySelector("#btn-nl-clear-custom-logo") as HTMLButtonElement;
    this.customLogoStatusEl = this.container.querySelector("#nl-custom-logo-status") as HTMLElement;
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

  private syncUI(): void {
    const hasFreePos = Boolean(this.settings.freePosition);

    this.freePosRowEl?.classList.toggle("hidden", !hasFreePos);
    if (this.freePosTextEl) {
      this.freePosTextEl.textContent = hasFreePos
        ? `Custom (${this.settings.freePosition?.xPercent}%, ${this.settings.freePosition?.yPercent}%)`
        : "";
    }
    this.marginGroupEl?.classList.toggle("hidden", hasFreePos);

    this.container.querySelectorAll(".pos-btn").forEach((b) => {
      const btnPos = b.getAttribute("data-pos");
      const matches =
        !hasFreePos &&
        (this.settings.placement === btnPos ||
          (this.settings.placement === "left" && btnPos === "left-bottom") ||
          (this.settings.placement === "right" && btnPos === "right-bottom"));
      b.classList.toggle("active", matches);
    });

    if (this.scaleInput && this.scaleValEl) {
      const scalePct = Math.round(this.settings.logoScale * 100);
      this.scaleInput.value = scalePct.toString();
      this.scaleValEl.textContent = `${scalePct}%`;
      updateRangeFill(this.scaleInput);
    }
    if (this.marginInput && this.marginValEl) {
      this.marginInput.value = this.settings.offsetX.toString();
      this.marginValEl.textContent = `${this.settings.offsetX}%`;
      updateRangeFill(this.marginInput);
    }
    if (this.whiteCheckbox) {
      this.whiteCheckbox.checked = this.settings.useWhite;
    }
    if (this.shadowCheckbox) {
      this.shadowCheckbox.checked = this.settings.shadow.enabled;
    }
    this.shadowBodyEl?.classList.toggle("hidden", !this.settings.shadow.enabled);
    if (this.shadowBlurInput && this.shadowBlurValEl) {
      this.shadowBlurInput.value = this.settings.shadow.blur.toString();
      this.shadowBlurValEl.textContent = `${this.settings.shadow.blur}px`;
      updateRangeFill(this.shadowBlurInput);
    }
    if (this.shadowOpacityInput && this.shadowOpacityValEl) {
      const opacityPct = Math.round(this.settings.shadow.opacity * 100);
      this.shadowOpacityInput.value = opacityPct.toString();
      this.shadowOpacityValEl.textContent = `${opacityPct}%`;
      updateRangeFill(this.shadowOpacityInput);
    }

    this.syncCustomLogoUI();
  }

  private bindEvents(): void {
    this.abortController.abort();
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.container.querySelector("#btn-nl-upload-custom-logo")?.addEventListener(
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
      () => this.onCustomLogoClear?.(),
      { signal }
    );

    this.container.querySelectorAll(".pos-btn").forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          const pos = btn.getAttribute("data-pos") as LogoPlacement | LogoSide;
          if (pos) {
            this.settings.placement = pos;
            this.settings.freePosition = null;
            this.syncUI();
            this.emitChange();
          }
        },
        { signal }
      );
    });

    this.container.querySelector("#btn-snap-preset")?.addEventListener(
      "click",
      () => {
        this.settings.freePosition = null;
        this.syncUI();
        this.emitChange();
      },
      { signal }
    );

    this.scaleInput?.addEventListener(
      "input",
      () => {
        const val = parseInt(this.scaleInput.value, 10);
        this.settings.logoScale = val / 100;
        this.scaleValEl.textContent = `${val}%`;
        updateRangeFill(this.scaleInput);
        this.emitChange("nl-scale");
      },
      { signal }
    );

    this.marginInput?.addEventListener(
      "input",
      () => {
        const val = parseFloat(this.marginInput.value);
        this.settings.offsetX = val;
        this.settings.offsetY = val;
        this.marginValEl.textContent = `${val}%`;
        updateRangeFill(this.marginInput);
        this.emitChange("nl-margin");
      },
      { signal }
    );

    this.whiteCheckbox?.addEventListener(
      "change",
      () => {
        this.settings.useWhite = this.whiteCheckbox.checked;
        this.emitChange();
      },
      { signal }
    );

    this.shadowCheckbox?.addEventListener(
      "change",
      () => {
        this.settings.shadow.enabled = this.shadowCheckbox.checked;
        this.shadowBodyEl?.classList.toggle("hidden", !this.settings.shadow.enabled);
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
        this.emitChange("nl-shadow-blur");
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
        this.emitChange("nl-shadow-opacity");
      },
      { signal }
    );

    this.container.querySelector("#btn-reset-logo")?.addEventListener(
      "click",
      () => this.reset(),
      { signal }
    );
  }

  public setFreePosition(xPercent: number, yPercent: number, notify = true): void {
    this.settings.freePosition = { xPercent, yPercent };
    this.syncUI();
    if (notify) {
      this.emitChange("nl-drag");
    }
  }

  public reset(): void {
    this.settings = this.cloneSettings(DEFAULT_NORMALLOGO_SETTINGS);
    this.syncUI();
    this.emitChange();
  }

  public setVisible(visible: boolean): void {
    this.container.classList.toggle("hidden", !visible);
  }
}
