import type {
  AppMode,
  CurvesState,
  EditorState,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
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
    photocardControls.setVisible(newMode === "photocard");
    logoControls.setVisible(newMode === "logo-only");
    updateUIState();
    scheduler.requestRender();
  },
});

// PhotoCard Controls (Workflow A: Dynamic Frame Style + 6 Logo Placements)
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
// Initially hidden if default mode is photocard
logoControls.setVisible(state.mode === "logo-only");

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
  onExport: async () => {
    await handleExport();
  },
});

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

btnReplacePhoto.addEventListener("click", () => {
  fileInput.click();
});

btnRemovePhoto.addEventListener("click", () => {
  uploadManager.removeImage();
  state.sourceImage = null;
  state.transform = { ...DEFAULT_TRANSFORM };
  controlsManager.setZoom(1.0);

  updateUIState();
  scheduler.requestRender();
  showToast("Photo removed", "info", 2000);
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
  }

  controlsManager.updateExportState(
    hasImage,
    state.sourceImage?.width,
    state.sourceImage?.height,
    state.isExporting,
    state.mode
  );
}

// High-Resolution Export Handler
async function handleExport(): Promise<void> {
  if (state.isExporting) return;

  if (!state.sourceImage) {
    showToast("Please upload a photo before exporting", "error");
    return;
  }

  try {
    state.isExporting = true;
    updateUIState();

    const modeLabel = state.mode === "photocard" ? "PhotoCard" : "branded photo";
    showToast(`Exporting ${modeLabel} at native resolution (${state.sourceImage.width} × ${state.sourceImage.height} px)...`, "info", 2000);

    const blob = await compileHighResolutionExport(state);
    const filename = generateExportFilename(state.mode);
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
