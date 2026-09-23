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
        <div class="mode-tabs" role="tablist" aria-label="Workflow Mode Selector">
          <button 
            type="button" 
            role="tab" 
            aria-selected="${this.currentMode === "photocard" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "photocard" ? "active" : ""}" 
            data-mode="photocard"
            id="tab-photocard"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="3" y1="9" x2="21" y2="9"></line>
              <line x1="9" y1="21" x2="9" y2="9"></line>
            </svg>
            PhotoCard
          </button>

          <button 
            type="button" 
            role="tab" 
            aria-selected="${this.currentMode === "logo-only" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "logo-only" ? "active" : ""}" 
            data-mode="logo-only"
            id="tab-logo-only"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
              <path d="M2 17l10 5 10-5"></path>
              <path d="M2 12l10 5 10-5"></path>
            </svg>
            Logo on Photo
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
