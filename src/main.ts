import type { EditorState, FrameAsset, PhotoAdjustments, SourceImage, TransformState } from "./types/index.ts";
import { DEFAULT_ADJUSTMENTS, DEFAULT_FRAMES, DEFAULT_TRANSFORM } from "./config/frames.ts";
import { calculateCoverGeometry } from "./core/geometry.ts";
import {
  compileHighResolutionExport,
  generateExportFilename,
  renderPreview,
  RenderScheduler,
  triggerBlobDownload,
} from "./core/renderer.ts";
import { CanvasInteraction } from "./ui/canvas-interaction.ts";
import { ControlsManager } from "./ui/controls.ts";
import { FrameSelector } from "./ui/frame-selector.ts";
import { UploadManager } from "./ui/upload.ts";

// Initialize Central Editor State
const state: EditorState = {
  selectedFrameId: DEFAULT_FRAMES[0].id,
  frames: new Map<string, FrameAsset>(),
  sourceImage: null,
  transform: { ...DEFAULT_TRANSFORM },
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  isExporting: false,
  statusMessage: null,
};

// Expose state for development/testing inspection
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
const frameSelectorContainer = document.getElementById("frame-selector-container") as HTMLElement;
const controlsContainer = document.getElementById("controls-container") as HTMLElement;
const toastContainer = document.getElementById("toast-container") as HTMLElement;

// Toast Notification Manager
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

// Render Scheduler
const scheduler = new RenderScheduler((_token) => {
  renderPreview(state, {
    previewCanvas,
    containerElement: previewWrapper,
  });
});

// Controls Manager Instance Reference
let controlsManager: ControlsManager;

// Canvas Direct Manipulation (Pointer Events)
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

// Controls Panel
controlsManager = new ControlsManager({
  containerElement: controlsContainer,
  initialAdjustments: state.adjustments,
  initialTransform: state.transform,
  onAdjustmentsChange: (newAdjustments: PhotoAdjustments) => {
    state.adjustments = newAdjustments;
    scheduler.requestRender();
  },
  onZoomChange: (newZoom: number) => {
    state.transform.zoom = newZoom;

    // Recalculate pan constraints with new zoom and clamp pan
    const activeFrame = state.frames.get(state.selectedFrameId);
    if (activeFrame && state.sourceImage) {
      const geo = calculateCoverGeometry(
        activeFrame.width,
        activeFrame.height,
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
    scheduler.requestRender();
    showToast("Adjustments and composition reset", "info", 2000);
  },
  onExport: async () => {
    await handleExport();
  },
});

// Frame Selector Component
const frameSelector = new FrameSelector({
  containerElement: frameSelectorContainer,
  initialConfigs: DEFAULT_FRAMES,
  selectedFrameId: state.selectedFrameId,
  onFrameSelected: (frame: FrameAsset) => {
    state.selectedFrameId = frame.id;
    state.frames.set(frame.id, frame);

    // Recompute pan bounds for the newly selected frame
    if (state.sourceImage) {
      const geo = calculateCoverGeometry(
        frame.width,
        frame.height,
        state.sourceImage.width,
        state.sourceImage.height,
        state.transform
      );
      state.transform.panX = geo.clampedPanX;
      state.transform.panY = geo.clampedPanY;
    }

    updateUIState();
    scheduler.requestRender();
  },
  onError: (error: string) => {
    showToast(error, "error", 6000);
  },
});

// Upload Manager (Drag-and-Drop, File Picker, Clipboard Paste)
const uploadManager = new UploadManager({
  dropzoneElement: dropzone,
  fileInputElement: fileInput,
  onImageLoaded: (image: SourceImage) => {
    state.sourceImage = image;

    // Reset transform to centered cover composition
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

// "Change Photo" action
btnReplacePhoto.addEventListener("click", () => {
  fileInput.click();
});

// "Remove Photo" action
btnRemovePhoto.addEventListener("click", () => {
  uploadManager.removeImage();
  state.sourceImage = null;
  state.transform = { ...DEFAULT_TRANSFORM };
  controlsManager.setZoom(1.0);

  updateUIState();
  scheduler.requestRender();
  showToast("Photo removed", "info", 2000);
});

// Updates toolbar and download button state
function updateUIState(): void {
  const activeFrame = state.frames.get(state.selectedFrameId);
  const hasImage = Boolean(state.sourceImage && state.sourceImage.bitmap);

  if (hasImage && activeFrame && activeFrame.loaded) {
    dropzone.classList.add("hidden");
    canvasToolbar.classList.remove("hidden");
    canvasInfoBadge.textContent = `${activeFrame.width} × ${activeFrame.height} px • ${activeFrame.name}`;
  } else {
    dropzone.classList.remove("hidden");
    canvasToolbar.classList.add("hidden");
  }

  controlsManager.updateExportState(
    hasImage,
    activeFrame?.width,
    activeFrame?.height,
    state.isExporting
  );
}

// Export Execution Handler
async function handleExport(): Promise<void> {
  if (state.isExporting) return;

  const activeFrame = state.frames.get(state.selectedFrameId);
  if (!activeFrame || !activeFrame.loaded) {
    showToast("Active frame is not ready for export", "error");
    return;
  }

  if (!state.sourceImage) {
    showToast("Please upload a photo before exporting", "error");
    return;
  }

  try {
    state.isExporting = true;
    updateUIState();

    showToast("Compositing native resolution delivery card...", "info", 2000);

    const blob = await compileHighResolutionExport(state);
    const filename = generateExportFilename();
    triggerBlobDownload(blob, filename);

    showToast(`Exported "${filename}" (${activeFrame.width} × ${activeFrame.height} px)`, "success", 4000);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Export failed";
    showToast(`Export error: ${msg}`, "error", 6000);
  } finally {
    state.isExporting = false;
    updateUIState();
  }
}

// Window resize listener with ResizeObserver for ultra-responsive layout
const resizeObserver = new ResizeObserver(() => {
  scheduler.requestRender();
});
resizeObserver.observe(previewWrapper);

// Keep frame map synchronized with FrameSelector
setInterval(() => {
  const all = frameSelector.getAllFrames();
  all.forEach((v, k) => state.frames.set(k, v));
}, 1000);
