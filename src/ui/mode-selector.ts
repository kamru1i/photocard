import type { AppMode } from "../types/index.ts";
import { icons } from "./icons.ts";

export interface ModeSelectorOptions {
  containerElement: HTMLElement;
  initialMode: AppMode;
  onModeChange: (newMode: AppMode) => void;
}

export class ModeSelector {
  private container: HTMLElement;
  private currentMode: AppMode;
  private onModeChange: (newMode: AppMode) => void;
  private abortController = new AbortController();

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
        <div class="mode-tabs" role="tablist" aria-label="Workflow Mode Selector">
          <button
            type="button"
            role="tab"
            aria-selected="${this.currentMode === "photocard" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "photocard" ? "active" : ""}"
            data-mode="photocard"
            id="tab-photocard"
          >
            ${icons.frame(15)}
            <span>PhotoCard</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected="${this.currentMode === "logo-only" ? "true" : "false"}"
            class="mode-tab ${this.currentMode === "logo-only" ? "active" : ""}"
            data-mode="logo-only"
            id="tab-logo-only"
          >
            ${icons.layers(15)}
            <span>Logo on Photo</span>
          </button>
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    this.abortController.abort();
    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.container.querySelectorAll(".mode-tab").forEach((tab) => {
      tab.addEventListener(
        "click",
        () => {
          const mode = tab.getAttribute("data-mode") as AppMode;
          if (mode && mode !== this.currentMode) {
            this.setMode(mode);
            this.onModeChange(mode);
          }
        },
        { signal }
      );
    });
  }

  public destroy(): void {
    this.abortController.abort();
  }

  public setMode(mode: AppMode): void {
    this.currentMode = mode;
    this.container.querySelectorAll(".mode-tab").forEach((t) => {
      const isTarget = t.getAttribute("data-mode") === mode;
      t.classList.toggle("active", isTarget);
      t.setAttribute("aria-selected", isTarget ? "true" : "false");
    });
  }

  public getMode(): AppMode {
    return this.currentMode;
  }
}
