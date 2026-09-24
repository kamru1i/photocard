import type {
  AppMode,
  CurvesState,
  EditorState,
  ExportOptions,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
  SidebarTab,
  SourceImage,
  TransformState,
} from "./types/index.ts";
import {
  createDefaultCurves,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_NORMALLOGO_SETTINGS,
  DEFAULT_PHOTOCARD_SETTINGS,
  DEFAULT_TRANSFORM,
  LOGO_PATHS,
} from "./config/frame-styles.ts";
import { calculatePhotoGeometry } from "./core/geometry.ts";
import { loadLogoAsset } from "./core/asset-loader.ts";
import {
  compileHighResolutionExport,
  generateExportFilename,
  renderPreview,
  RenderScheduler,
  triggerBlobDownload,
} from "./core/renderer.ts";
import { CanvasInteraction } from "./ui/canvas-interaction.ts";
import { ControlsManager } from "./ui/controls.ts";
import { CurvesPanel } from "./ui/curves-panel.ts";
import { LogoControls } from "./ui/logo-controls.ts";
import { ModeSelector } from "./ui/mode-selector.ts";
import { PhotoCardControls } from "./ui/photocard-controls.ts";
import { UploadManager } from "./ui/upload.ts";

// Initialize Central Editor State
const state: EditorState = {
  mode: "photocard",
  sourceImage: null,
  transform: { ...DEFAULT_TRANSFORM },
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  curves: createDefaultCurves(),
  photocard: { ...DEFAULT_PHOTOCARD_SETTINGS },
  normalLogo: { ...DEFAULT_NORMALLOGO_SETTINGS },
  logos: {
    default: { bitmap: null, width: 0, height: 0, loaded: false },
    white: { bitmap: null, width: 0, height: 0, loaded: false },
  },
  isExporting: false,
  statusMessage: null,
};

let activeSidebarTab: SidebarTab = "frame";

// Expose state globally for headless testing and inspection
if (typeof window !== "undefined") {
  (window as unknown as { __PHOTO_CARD_STATE__: EditorState }).__PHOTO_CARD_STATE__ = state;
}

// DOM Elements
const previewCanvas = document.getElementById("preview-canvas") as HTMLCanvasElement;
const previewWrapper = document.getElementById("preview-wrapper") as HTMLElement;
const dropzone = document.getElementById("dropzone") as HTMLElement;
const fileInput = document.getElementById("file-input") as HTMLInputElement;
const canvasToolbar = document.getElementById("canvas-toolbar") as HTMLElement;
const canvasInfoBadge = document.getElementById("canvas-info-badge") as HTMLElement;
const btnReplacePhoto = document.getElementById("btn-replace-photo") as HTMLButtonElement;
const btnRemovePhoto = document.getElementById("btn-remove-photo") as HTMLButtonElement;
const canvasContextMenu = document.getElementById("canvas-context-menu") as HTMLElement;
const ctxMenuDimensions = document.getElementById("ctx-menu-dimensions") as HTMLElement;
const ctxReplacePhoto = document.getElementById("ctx-replace-photo") as HTMLButtonElement;
const ctxResetFraming = document.getElementById("ctx-reset-framing") as HTMLButtonElement;
const ctxQuickExport = document.getElementById("ctx-quick-export") as HTMLButtonElement;
const ctxRemovePhoto = document.getElementById("ctx-remove-photo") as HTMLButtonElement;
const sidebarTabsContainer = document.getElementById("sidebar-tabs") as HTMLElement;
const tabBtnFrame = document.getElementById("tab-btn-frame") as HTMLButtonElement;
const modeSelectorContainer = document.getElementById("mode-selector-container") as HTMLElement;
const photocardControlsContainer = document.getElementById("photocard-controls-container") as HTMLElement;
const logoControlsContainer = document.getElementById("logo-controls-container") as HTMLElement;
const curvesContainer = document.getElementById("curves-container") as HTMLElement;
const controlsContainer = document.getElementById("controls-container") as HTMLElement;
const toastContainer = document.getElementById("toast-container") as HTMLElement;

// Toast Notifications
function showToast(text: string, type: "info" | "success" | "error" = "info", duration = 4000): void {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = text;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, duration);
}

// Central Render Scheduler
const scheduler = new RenderScheduler((_token) => {
  renderPreview(state, {
    previewCanvas,
    containerElement: previewWrapper,
  });
});

// Asynchronously preload independent Biqolpo logo assets
async function preloadLogos(): Promise<void> {
  try {
    const [defaultLogo, whiteLogo] = await Promise.all([
      loadLogoAsset(LOGO_PATHS.default, "biqolpo", "Biqolpo Logo"),
      loadLogoAsset(LOGO_PATHS.white, "biqolpo-white", "Biqolpo White Logo"),
    ]);

    state.logos.default = defaultLogo;
    state.logos.white = whiteLogo;
  } catch (err) {
    console.error("Failed to preload logo assets:", err);
  } finally {
    scheduler.requestRender();
  }
}
preloadLogos();

// Mode Selector (Workflow A: PhotoCard vs Workflow B: Logo on Photo)
new ModeSelector({
  containerElement: modeSelectorContainer,
  initialMode: state.mode,
  onModeChange: (newMode: AppMode) => {
    state.mode = newMode;
    if (tabBtnFrame) {
      tabBtnFrame.textContent = newMode === "photocard" ? "Frame & Badges" : "Logo Placement";
    }
    switchSidebarTab(activeSidebarTab);
    updateUIState();
    scheduler.requestRender();
  },
});

// PhotoCard Controls (Workflow A: Dynamic Frame Style + Badge Placements & Rotation)
const photocardControls = new PhotoCardControls({
  containerElement: photocardControlsContainer,
  initialSettings: state.photocard,
  onSettingsChange: (newSettings: PhotoCardSettings) => {
    state.photocard = newSettings;
    scheduler.requestRender();
  },
});

// Normal Logo Controls (Workflow B: Corner Placement on Photo)
const logoControls = new LogoControls({
  containerElement: logoControlsContainer,
  initialSettings: state.normalLogo,
  onSettingsChange: (newSettings: NormalLogoSettings) => {
    state.normalLogo = newSettings;
    scheduler.requestRender();
  },
});

// Curves Panel (Interactive RGB Curve editor)
const curvesPanel = new CurvesPanel({
  containerElement: curvesContainer,
  initialCurves: state.curves,
  onCurvesChange: (newCurves: CurvesState) => {
    state.curves = newCurves;
    scheduler.requestRender();
  },
});

// Canvas Interaction (Pointer dragging, badge snapping & wheel zooming)
new CanvasInteraction({
  canvas: previewCanvas,
  getState: () => state,
  onTransformChange: (newTransform: TransformState) => {
    state.transform = newTransform;
    scheduler.requestRender();
  },
  onZoomChange: (newZoom: number) => {
    controlsManager.setZoom(newZoom);
  },
  onLogoFreePositionChange: (pos) => {
    if (state.mode === "logo-only") {
      state.normalLogo.freePosition = pos;
      logoControls.setFreePosition(pos.xPercent, pos.yPercent, false);
    } else if (state.mode === "photocard") {
      state.photocard.logoFreePos = pos;
    }
    scheduler.requestRender();
  },
  onReviewFreePositionChange: (pos) => {
    if (state.mode === "photocard") {
      state.photocard.reviewFreePos = pos;
    }
    scheduler.requestRender();
  },
});

// Photo Adjustments & Export Controls Panel
const controlsManager = new ControlsManager({
  containerElement: controlsContainer,
  initialAdjustments: state.adjustments,
  initialTransform: state.transform,
  onAdjustmentsChange: (newAdjustments: PhotoAdjustments) => {
    state.adjustments = newAdjustments;
    scheduler.requestRender();
  },
  onZoomChange: (newZoom: number) => {
    state.transform.zoom = newZoom;

    if (state.sourceImage) {
      const geo = calculatePhotoGeometry(
        state.sourceImage.width,
        state.sourceImage.height,
        state.transform
      );
      state.transform.panX = geo.clampedPanX;
      state.transform.panY = geo.clampedPanY;
    }

    scheduler.requestRender();
  },
  onReset: () => {
    state.transform = { ...DEFAULT_TRANSFORM };
    state.adjustments = { ...DEFAULT_ADJUSTMENTS };
    state.curves = createDefaultCurves();
    curvesPanel.setCurves(state.curves);
    photocardControls.reset();
    logoControls.reset();
    scheduler.requestRender();
    showToast("Adjustments, curves, and composition reset", "info", 2000);
  },
  onExport: async (exportOptions: ExportOptions) => {
    await handleExport(exportOptions);
  },
});

// Sidebar 3-Tab Navigation Controller
function switchSidebarTab(tab: SidebarTab): void {
  activeSidebarTab = tab;

  const tabButtons = sidebarTabsContainer?.querySelectorAll(".sidebar-tab-btn");
  tabButtons?.forEach((btn) => {
    const isMatch = btn.getAttribute("data-tab") === tab;
    btn.classList.toggle("active", isMatch);
    btn.setAttribute("aria-selected", isMatch ? "true" : "false");
  });

  const isFrameTab = tab === "frame";
  photocardControls.setVisible(isFrameTab && state.mode === "photocard");
  logoControls.setVisible(isFrameTab && state.mode === "logo-only");

  controlsManager.setAdjustmentsTabVisible(tab === "adjustments");
  curvesContainer.classList.toggle("hidden", tab !== "curves");
}

sidebarTabsContainer?.querySelectorAll(".sidebar-tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.getAttribute("data-tab") as SidebarTab;
    if (tab) {
      switchSidebarTab(tab);
    }
  });
});

// Initialize default tab view (Tab 1: Frame & Badges)
switchSidebarTab("frame");

// Upload Manager
const uploadManager = new UploadManager({
  dropzoneElement: dropzone,
  fileInputElement: fileInput,
  onImageLoaded: (image: SourceImage) => {
    state.sourceImage = image;
    state.transform = { ...DEFAULT_TRANSFORM };
    controlsManager.setZoom(1.0);

    updateUIState();
    scheduler.requestRender();
    showToast(`Loaded "${image.filename}" (${image.width} × ${image.height} px)`, "success");
  },
  onError: (error: string) => {
    showToast(error, "error", 5000);
  },
});

function triggerRemovePhoto(): void {
  hideContextMenu();
  uploadManager.removeImage();
  state.sourceImage = null;
  state.transform = { ...DEFAULT_TRANSFORM };
  controlsManager.setZoom(1.0);

  updateUIState();
  scheduler.requestRender();
  showToast("Photo removed", "info", 2000);
}

btnReplacePhoto.addEventListener("click", () => {
  fileInput.click();
});

btnRemovePhoto.addEventListener("click", () => {
  triggerRemovePhoto();
});

// Right-Click Context Menu on Canvas / Preview Area
function hideContextMenu(): void {
  canvasContextMenu?.classList.add("hidden");
}

previewWrapper.addEventListener("contextmenu", (e: MouseEvent) => {
  if (!state.sourceImage || !state.sourceImage.bitmap) return;
  e.preventDefault();

  const rect = previewWrapper.getBoundingClientRect();
  const menuW = 230;
  const menuH = 185;
  let left = e.clientX - rect.left;
  let top = e.clientY - rect.top;

  if (left + menuW > rect.width - 12) {
    left = Math.max(12, rect.width - menuW - 12);
  }
  if (top + menuH > rect.height - 12) {
    top = Math.max(12, rect.height - menuH - 12);
  }

  if (ctxMenuDimensions) {
    ctxMenuDimensions.textContent = `${state.sourceImage.filename} (${state.sourceImage.width} × ${state.sourceImage.height} px)`;
  }

  canvasContextMenu.style.left = `${left}px`;
  canvasContextMenu.style.top = `${top}px`;
  canvasContextMenu.classList.remove("hidden");
});

ctxReplacePhoto?.addEventListener("click", () => {
  hideContextMenu();
  fileInput.click();
});

ctxResetFraming?.addEventListener("click", () => {
  hideContextMenu();
  state.transform = { ...DEFAULT_TRANSFORM };
  state.adjustments = { ...DEFAULT_ADJUSTMENTS };
  state.curves = createDefaultCurves();
  controlsManager.resetAll();
  curvesPanel.setCurves(state.curves);
  scheduler.requestRender();
  showToast("Framing and adjustments reset", "info", 2000);
});

ctxQuickExport?.addEventListener("click", () => {
  hideContextMenu();
  void handleExport(controlsManager.getExportOptions());
});

ctxRemovePhoto?.addEventListener("click", () => {
  triggerRemovePhoto();
});

window.addEventListener("click", (e: MouseEvent) => {
  if (!canvasContextMenu.classList.contains("hidden") && !canvasContextMenu.contains(e.target as Node)) {
    hideContextMenu();
  }
});

window.addEventListener("keydown", (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    hideContextMenu();
  }
});

function updateUIState(): void {
  const hasImage = Boolean(state.sourceImage && state.sourceImage.bitmap);

  if (hasImage && state.sourceImage) {
    dropzone.classList.add("hidden");
    canvasToolbar.classList.remove("hidden");
    const modeName = state.mode === "photocard" ? "PhotoCard" : "Logo on Photo";
    canvasInfoBadge.textContent = `${state.sourceImage.width} × ${state.sourceImage.height} px • ${modeName}`;
  } else {
    dropzone.classList.remove("hidden");
    canvasToolbar.classList.add("hidden");
    hideContextMenu();
  }

  controlsManager.updateExportState(
    hasImage,
    state.sourceImage?.width,
    state.sourceImage?.height,
    state.isExporting,
    state.mode
  );
}

// High-Resolution Multi-Format Export Handler
async function handleExport(exportOptions?: ExportOptions): Promise<void> {
  if (state.isExporting) return;

  if (!state.sourceImage) {
    showToast("Please upload a photo before exporting", "error");
    return;
  }

  const opts = exportOptions ?? controlsManager.getExportOptions();
  const fmtUpper = opts.format === "jpeg" ? "JPG" : opts.format.toUpperCase();

  try {
    state.isExporting = true;
    updateUIState();

    const modeLabel = state.mode === "photocard" ? "PhotoCard" : "branded photo";
    showToast(`Exporting ${modeLabel} (${fmtUpper}) at native resolution (${state.sourceImage.width} × ${state.sourceImage.height} px)...`, "info", 2000);

    const blob = await compileHighResolutionExport(state, undefined, opts);
    const filename = generateExportFilename(state.mode, state, opts.format);
    triggerBlobDownload(blob, filename);

    showToast(`Exported "${filename}" (${state.sourceImage.width} × ${state.sourceImage.height} px)`, "success", 4000);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Export failed";
    showToast(`Export error: ${msg}`, "error", 6000);
  } finally {
    state.isExporting = false;
    updateUIState();
  }
}

// Window resize listener
const resizeObserver = new ResizeObserver(() => {
  scheduler.requestRender();
});
resizeObserver.observe(previewWrapper);
