import type { AppMode, CurvesState, EditorState, LogoConfig, OverlayAsset, PhotoAdjustments, SourceImage, TransformState } from "./types/index.ts";
import {
  createDefaultCurves,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_LOGO,
  DEFAULT_TRANSFORM,
  LOGO_ASSETS,
  MODE_ASSETS,
} from "./config/assets.ts";
import { calculatePhotoGeometry } from "./core/geometry.ts";
import { loadOverlayAsset } from "./core/asset-loader.ts";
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
import { UploadManager } from "./ui/upload.ts";

// Initialize Central Editor State
const state: EditorState = {
  mode: "delivery-update",
  sourceImage: null,
  transform: { ...DEFAULT_TRANSFORM },
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  curves: createDefaultCurves(),
  logo: { ...DEFAULT_LOGO },
  overlays: new Map<string, OverlayAsset>(),
  isExporting: false,
  statusMessage: null,
};

// Expose state for testing and inspection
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

// Asynchronously preload all template & logo overlay assets
async function preloadOverlays(): Promise<void> {
  const loads = [
    loadOverlayAsset(
      MODE_ASSETS["delivery-update"].id,
      MODE_ASSETS["delivery-update"].name,
      MODE_ASSETS["delivery-update"].url,
      MODE_ASSETS["delivery-update"].fallbackUrl
    ),
    loadOverlayAsset(
      MODE_ASSETS["customer-review"].id,
      MODE_ASSETS["customer-review"].name,
      MODE_ASSETS["customer-review"].url,
      MODE_ASSETS["customer-review"].fallbackUrl
    ),
    loadOverlayAsset(
      LOGO_ASSETS.default.id,
      LOGO_ASSETS.default.name,
      LOGO_ASSETS.default.url
    ),
    loadOverlayAsset(
      LOGO_ASSETS.white.id,
      LOGO_ASSETS.white.name,
      LOGO_ASSETS.white.url
    ),
  ];

  const results = await Promise.allSettled(loads);
  results.forEach((res) => {
    if (res.status === "fulfilled") {
      state.overlays.set(res.value.id, res.value);
    }
  });

  scheduler.requestRender();
}
preloadOverlays();

// Mode Selector
new ModeSelector({
  containerElement: modeSelectorContainer,
  initialMode: state.mode,
  onModeChange: (newMode: AppMode) => {
    state.mode = newMode;
    logoControls.setVisible(newMode === "logo-only");
    updateUIState();
    scheduler.requestRender();
  },
});

// Logo Controls (Visible in Logo Only mode)
const logoControls = new LogoControls({
  containerElement: logoControlsContainer,
  initialConfig: state.logo,
  onLogoChange: (newLogo: LogoConfig) => {
    state.logo = newLogo;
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

// Canvas Interaction (Pointer dragging & wheel zooming)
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
    const modeName =
      state.mode === "delivery-update"
        ? "Delivery Update"
        : state.mode === "customer-review"
        ? "Customer Review"
        : "Logo Only";
    canvasInfoBadge.textContent = `${state.sourceImage.width} × ${state.sourceImage.height} px • ${modeName}`;
  } else {
    dropzone.classList.remove("hidden");
    canvasToolbar.classList.add("hidden");
  }

  controlsManager.updateExportState(
    hasImage,
    state.sourceImage?.width,
    state.sourceImage?.height,
    state.isExporting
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

    showToast(`Exporting at native resolution (${state.sourceImage.width} × ${state.sourceImage.height} px)...`, "info", 2000);

    const blob = await compileHighResolutionExport(state);
    const filename = generateExportFilename();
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
