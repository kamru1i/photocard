import type { FrameAsset, FrameConfig } from "../types/index.ts";
import { loadFrameAsset } from "../core/asset-loader.ts";

export interface FrameSelectorOptions {
  containerElement: HTMLElement;
  initialConfigs: FrameConfig[];
  selectedFrameId: string;
  onFrameSelected: (frame: FrameAsset) => void;
  onError: (error: string) => void;
}

export class FrameSelector {
  private container: HTMLElement;
  private frames: Map<string, FrameAsset> = new Map();
  private selectedId: string;
  private onFrameSelected: (frame: FrameAsset) => void;
  private onError: (error: string) => void;

  constructor(options: FrameSelectorOptions) {
    this.container = options.containerElement;
    this.selectedId = options.selectedFrameId;
    this.onFrameSelected = options.onFrameSelected;
    this.onError = options.onError;

    this.init(options.initialConfigs);
  }

  private async init(configs: FrameConfig[]): Promise<void> {
    this.renderSkeleton(configs);

    // Asynchronously load all configured frames in parallel
    const promises = configs.map(async (cfg) => {
      const asset = await loadFrameAsset(cfg);
      this.frames.set(asset.id, asset);
      this.updateFrameItemUI(asset);

      if (asset.id === this.selectedId) {
        if (asset.loaded) {
          this.onFrameSelected(asset);
        } else if (asset.error) {
          this.onError(`Failed to load ${cfg.name}: ${asset.error}`);
        }
      }
    });

    await Promise.allSettled(promises);
  }

  private renderSkeleton(configs: FrameConfig[]): void {
    this.container.innerHTML = `
      <div class="frame-selector-header">
        <label class="control-label">Overlay Frame</label>
        <button type="button" class="btn-text-sm" id="btn-custom-frame-toggle">+ Custom URL</button>
      </div>
      <div class="custom-frame-row hidden" id="custom-frame-row">
        <input type="url" id="custom-frame-url" placeholder="https://raw.githubusercontent.com/.../frame.png" class="text-input" />
        <button type="button" id="btn-custom-frame-load" class="btn-sm btn-secondary">Load</button>
      </div>
      <div class="frame-grid" role="radiogroup" aria-label="Overlay Frame Options">
        ${configs
          .map(
            (cfg) => `
          <button 
            type="button" 
            role="radio" 
            aria-checked="${cfg.id === this.selectedId ? "true" : "false"}"
            class="frame-card ${cfg.id === this.selectedId ? "active" : ""}" 
            data-frame-id="${cfg.id}"
            id="frame-card-${cfg.id}"
          >
            <div class="frame-card-preview">
              <div class="frame-spinner" id="spinner-${cfg.id}"></div>
              <img src="${cfg.url}" alt="${cfg.name}" class="frame-card-thumb hidden" id="thumb-${cfg.id}" />
            </div>
            <div class="frame-card-info">
              <span class="frame-card-name">${cfg.name}</span>
              <span class="frame-card-dims" id="dims-${cfg.id}">Loading...</span>
            </div>
          </button>
        `
          )
          .join("")}
      </div>
    `;

    // Bind card clicks
    configs.forEach((cfg) => {
      const card = this.container.querySelector(`#frame-card-${cfg.id}`);
      card?.addEventListener("click", () => this.selectFrame(cfg.id));
    });

    // Bind custom URL toggle
    const toggleBtn = this.container.querySelector("#btn-custom-frame-toggle");
    const customRow = this.container.querySelector("#custom-frame-row");
    const customInput = this.container.querySelector("#custom-frame-url") as HTMLInputElement;
    const customLoadBtn = this.container.querySelector("#btn-custom-frame-load");

    toggleBtn?.addEventListener("click", () => {
      customRow?.classList.toggle("hidden");
      if (!customRow?.classList.contains("hidden")) {
        customInput?.focus();
      }
    });

    customLoadBtn?.addEventListener("click", async () => {
      const url = customInput.value.trim();
      if (!url) return;
      await this.loadCustomFrame(url);
    });

    customInput?.addEventListener("keydown", async (e) => {
      if (e.key === "Enter") {
        const url = customInput.value.trim();
        if (!url) return;
        await this.loadCustomFrame(url);
      }
    });
  }

  private updateFrameItemUI(asset: FrameAsset): void {
    const card = this.container.querySelector(`#frame-card-${asset.id}`);
    const dimsEl = this.container.querySelector(`#dims-${asset.id}`);
    const spinner = this.container.querySelector(`#spinner-${asset.id}`);
    const thumb = this.container.querySelector(`#thumb-${asset.id}`) as HTMLImageElement;

    spinner?.classList.add("hidden");

    if (asset.loaded) {
      if (dimsEl) dimsEl.textContent = `${asset.width} × ${asset.height} px`;
      thumb?.classList.remove("hidden");
      card?.classList.remove("error");
    } else if (asset.error) {
      if (dimsEl) dimsEl.textContent = "Load failed";
      card?.classList.add("error");
    }
  }

  public async loadCustomFrame(url: string): Promise<void> {
    const customId = `custom-${Date.now()}`;
    const config: FrameConfig = {
      id: customId,
      name: "Custom Frame",
      url,
    };

    // Add card to grid
    const grid = this.container.querySelector(".frame-grid");
    const cardHtml = `
      <button 
        type="button" 
        role="radio" 
        aria-checked="false"
        class="frame-card" 
        data-frame-id="${customId}"
        id="frame-card-${customId}"
      >
        <div class="frame-card-preview">
          <div class="frame-spinner" id="spinner-${customId}"></div>
          <img src="${url}" alt="Custom Frame" class="frame-card-thumb hidden" id="thumb-${customId}" />
        </div>
        <div class="frame-card-info">
          <span class="frame-card-name">Custom Frame</span>
          <span class="frame-card-dims" id="dims-${customId}">Loading...</span>
        </div>
      </button>
    `;

    grid?.insertAdjacentHTML("beforeend", cardHtml);
    const newCard = this.container.querySelector(`#frame-card-${customId}`);
    newCard?.addEventListener("click", () => this.selectFrame(customId));

    const asset = await loadFrameAsset(config);
    this.frames.set(customId, asset);
    this.updateFrameItemUI(asset);

    if (asset.loaded) {
      this.selectFrame(customId);
    } else {
      this.onError(`Failed to load custom frame: ${asset.error}`);
    }
  }

  public selectFrame(id: string): void {
    const asset = this.frames.get(id);
    if (!asset) return;

    this.selectedId = id;

    // Update active class & ARIA
    const allCards = this.container.querySelectorAll(".frame-card");
    allCards.forEach((c) => {
      const isTarget = c.getAttribute("data-frame-id") === id;
      c.classList.toggle("active", isTarget);
      c.setAttribute("aria-checked", isTarget ? "true" : "false");
    });

    if (asset.loaded) {
      this.onFrameSelected(asset);
    } else if (asset.error) {
      this.onError(`Frame "${asset.name}" could not be loaded: ${asset.error}`);
    }
  }

  public getFrame(id: string): FrameAsset | undefined {
    return this.frames.get(id);
  }

  public getAllFrames(): Map<string, FrameAsset> {
    return this.frames;
  }
}
