import type { AppMode } from "../types/index.ts";

export interface ModeSelectorOptions {
  containerElement: HTMLElement;
  initialMode: AppMode;
  onModeChange: (newMode: AppMode) => void;
}

export class ModeSelector {
  private container: HTMLElement;
  private currentMode: AppMode;
  private onModeChange: (newMode: AppMode) => void;

  constructor(options: ModeSelectorOptions) {
    this.container = options.containerElement;
    this.currentMode = options.initialMode;
    this.onModeChange = options.onModeChange;

    this.render();
    this.bindEvents();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="mode-selector-wrapper">
        <label class="control-label">Composition Mode</label>
        <div class="mode-tabs" role="tablist" aria-label="Template Mode Selector">
          <button 
            type="button" 
            role="tab" 
            aria-selected="${this.currentMode === "delivery-update" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "delivery-update" ? "active" : ""}" 
            data-mode="delivery-update"
            id="tab-delivery-update"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="1" y="3" width="15" height="13"></rect>
              <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
              <circle cx="5.5" cy="18.5" r="2.5"></circle>
              <circle cx="18.5" cy="18.5" r="2.5"></circle>
            </svg>
            Delivery Update
          </button>

          <button 
            type="button" 
            role="tab" 
            aria-selected="${this.currentMode === "customer-review" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "customer-review" ? "active" : ""}" 
            data-mode="customer-review"
            id="tab-customer-review"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
            Customer Review
          </button>

          <button 
            type="button" 
            role="tab" 
            aria-selected="${this.currentMode === "logo-only" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "logo-only" ? "active" : ""}" 
            data-mode="logo-only"
            id="tab-logo-only"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
              <path d="M2 17l10 5 10-5"></path>
              <path d="M2 12l10 5 10-5"></path>
            </svg>
            Logo Only
          </button>
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    const tabs = this.container.querySelectorAll(".mode-tab");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const mode = tab.getAttribute("data-mode") as AppMode;
        if (mode && mode !== this.currentMode) {
          this.setMode(mode);
          this.onModeChange(mode);
        }
      });
    });
  }

  public setMode(mode: AppMode): void {
    this.currentMode = mode;
    const tabs = this.container.querySelectorAll(".mode-tab");
    tabs.forEach((t) => {
      const isTarget = t.getAttribute("data-mode") === mode;
      t.classList.toggle("active", isTarget);
      t.setAttribute("aria-selected", isTarget ? "true" : "false");
    });
  }

  public getMode(): AppMode {
    return this.currentMode;
  }
}
