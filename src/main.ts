import type {
  AppMode,
  AspectRatioPreset,
  BatchPhotoItem,
  CanvasFillMode,
  ColorPreset,
  CompareMode,
  CurvesState,
  EditorState,
  ExportFormat,
  ExportOptions,
  NormalLogoSettings,
  PhotoAdjustments,
  PhotoCardSettings,
  SidebarTab,
  SnapGuidesState,
  SourceImage,
  TransformState,
} from "./types/index.ts";
import {
  createDefaultCurves,
  createDefaultNormalLogoSettings,
  createDefaultPhotoCardSettings,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_TRANSFORM,
  LOGO_PATHS,
  ZOOM_MAX,
  ZOOM_MIN,
} from "./config/frame-styles.ts";
import { calculatePhotoGeometry } from "./core/geometry.ts";
import { disposeSourceImage, loadLogoAsset, loadSourceImage } from "./core/asset-loader.ts";
import {
  compileHighResolutionExport,
  copyHighResolutionToClipboard,
  createThumbnailDataUrl,
  extractPreviewImageData,
  generateExportFilename,
  renderPreview,
  RenderScheduler,
  triggerBlobDownload,
} from "./core/renderer.ts";
import { HistoryManager, type HistorySnapshot } from "./core/history.ts";
import {
  deleteUserPreset,
  loadSavedTheme,
  loadUserPresets,
  saveTheme,
  saveUserPreset,
} from "./core/presets.ts";
import { generateSampleSourceImage } from "./core/sample-photos.ts";
import { buildZipBlob } from "./core/zip-builder.ts";
import { computeHistogramFromImageData } from "./image/histogram.ts";
import { computeAutoEnhanceAdjustments } from "./image/auto-enhance.ts";
import { CanvasInteraction } from "./ui/canvas-interaction.ts";
import { ControlsManager } from "./ui/controls.ts";
import { CurvesPanel } from "./ui/curves-panel.ts";
import { LogoControls } from "./ui/logo-controls.ts";
import { ModeSelector } from "./ui/mode-selector.ts";
import { PhotoCardControls } from "./ui/photocard-controls.ts";
import { UploadManager } from "./ui/upload.ts";
import { icons } from "./ui/icons.ts";

// Apply persisted theme before first paint
let currentTheme = loadSavedTheme();
document.documentElement.dataset.theme = currentTheme;

// Initialize Central Editor State
const state: EditorState = {
  mode: "photocard",
  sourceImage: null,
  aspectRatio: "original",
  fillMode: "cover",
  compareMode: "off",
  compareSplit: 50,
  transform: { ...DEFAULT_TRANSFORM },
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  curves: createDefaultCurves(),
  photocard: createDefaultPhotoCardSettings(),
  normalLogo: createDefaultNormalLogoSettings(),
  logos: {
    default: { bitmap: null, width: 0, height: 0, loaded: false },
    white: { bitmap: null, width: 0, height: 0, loaded: false },
  },
  customLogo: null,
  batchItems: [],
  activeBatchId: null,
  snapGuides: { verticalCenter: false, horizontalCenter: false },
  isExporting: false,
  statusMessage: null,
};

let activeSidebarTab: SidebarTab = "frame";
let compareModeBeforeSpace: CompareMode | null = null;
let isSpaceHeld = false;
let histogramTimer: number | null = null;
let isBatchExporting = false;

if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __PHOTO_CARD_STATE__: EditorState }).__PHOTO_CARD_STATE__ = state;
}

function getRequiredElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Required DOM element "#${id}" was not found.`);
  }
  return el as T;
}

// DOM Elements
const previewCanvas = getRequiredElement<HTMLCanvasElement>("preview-canvas");
const previewWrapper = getRequiredElement<HTMLElement>("preview-wrapper");
const dropzone = getRequiredElement<HTMLElement>("dropzone");
const fileInput = getRequiredElement<HTMLInputElement>("file-input");
const batchAddInput = getRequiredElement<HTMLInputElement>("batch-add-input");
const batchFilmstrip = getRequiredElement<HTMLElement>("batch-filmstrip");
const batchCountLabel = getRequiredElement<HTMLElement>("batch-count-label");
const batchThumbsRow = getRequiredElement<HTMLElement>("batch-thumbs-row");
const btnBatchAddMore = getRequiredElement<HTMLButtonElement>("btn-batch-add-more");
const btnBatchClear = getRequiredElement<HTMLButtonElement>("btn-batch-clear");
const btnAddBatch = getRequiredElement<HTMLButtonElement>("btn-add-batch");
const canvasToolbar = getRequiredElement<HTMLElement>("canvas-toolbar");
const canvasInfoBadge = getRequiredElement<HTMLElement>("canvas-info-badge");
const btnReplacePhoto = getRequiredElement<HTMLButtonElement>("btn-replace-photo");
const btnRemovePhoto = getRequiredElement<HTMLButtonElement>("btn-remove-photo");
const canvasHud = getRequiredElement<HTMLElement>("canvas-hud");
const btnUndo = getRequiredElement<HTMLButtonElement>("btn-undo");
const btnRedo = getRequiredElement<HTMLButtonElement>("btn-redo");
const btnHudZoomOut = getRequiredElement<HTMLButtonElement>("btn-hud-zoom-out");
const btnHudZoomFit = getRequiredElement<HTMLButtonElement>("btn-hud-zoom-fit");
const btnHudZoomIn = getRequiredElement<HTMLButtonElement>("btn-hud-zoom-in");
const btnHudCompare = getRequiredElement<HTMLButtonElement>("btn-hud-compare");
const btnHudHoldOriginal = getRequiredElement<HTMLButtonElement>("btn-hud-hold-original");
const btnThemeToggle = getRequiredElement<HTMLButtonElement>("btn-theme-toggle");
const themeIconSlot = getRequiredElement<HTMLElement>("theme-icon-slot");
const btnShortcuts = getRequiredElement<HTMLButtonElement>("btn-shortcuts");
const shortcutsModal = getRequiredElement<HTMLElement>("shortcuts-modal");
const btnCloseShortcuts = getRequiredElement<HTMLButtonElement>("btn-close-shortcuts");
const canvasContextMenu = getRequiredElement<HTMLElement>("canvas-context-menu");
const ctxMenuDimensions = getRequiredElement<HTMLElement>("ctx-menu-dimensions");
const ctxReplacePhoto = getRequiredElement<HTMLButtonElement>("ctx-replace-photo");
const ctxCopyImage = getRequiredElement<HTMLButtonElement>("ctx-copy-image");
const ctxResetFraming = getRequiredElement<HTMLButtonElement>("ctx-reset-framing");
const ctxQuickExport = getRequiredElement<HTMLButtonElement>("ctx-quick-export");
const ctxRemovePhoto = getRequiredElement<HTMLButtonElement>("ctx-remove-photo");
const sidebarTabsContainer = getRequiredElement<HTMLElement>("sidebar-tabs");
const tabBtnFrame = getRequiredElement<HTMLButtonElement>("tab-btn-frame");
const modeSelectorContainer = getRequiredElement<HTMLElement>("mode-selector-container");
const photocardControlsContainer = getRequiredElement<HTMLElement>("photocard-controls-container");
const logoControlsContainer = getRequiredElement<HTMLElement>("logo-controls-container");
const adjustmentsContainer = getRequiredElement<HTMLElement>("adjustments-container");
const exportContainer = getRequiredElement<HTMLElement>("export-container");
const curvesContainer = getRequiredElement<HTMLElement>("curves-container");
const toastContainer = getRequiredElement<HTMLElement>("toast-container");

function updateThemeIcon(): void {
  themeIconSlot.innerHTML = currentTheme === "dark" ? icons.sun(16) : icons.moon(16);
}
updateThemeIcon();

// Toast Notifications
function showToast(text: string, type: "info" | "success" | "error" = "info", duration = 3500): void {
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
    }, 280);
  }, duration);
}

// Render Scheduler
const scheduler = new RenderScheduler(() => {
  renderPreview(state, {
    previewCanvas,
    containerElement: previewWrapper,
  });
});

// History Manager (Undo / Redo)
function captureSnapshot(): HistorySnapshot {
  return {
    mode: state.mode,
    aspectRatio: state.aspectRatio,
    fillMode: state.fillMode,
    transform: state.transform,
    adjustments: state.adjustments,
    curves: state.curves,
    photocard: state.photocard,
    normalLogo: state.normalLogo,
  };
}

const history = new HistoryManager(captureSnapshot(), {
  maxEntries: 50,
  coalesceMs: 350,
  onChange: (canUndo, canRedo) => {
    btnUndo.disabled = !canUndo;
    btnRedo.disabled = !canRedo;
  },
});

function recordHistory(coalesceKey?: string): void {
  history.push(captureSnapshot(), coalesceKey);
}

function applySnapshot(snapshot: HistorySnapshot): void {
  state.mode = snapshot.mode;
  state.aspectRatio = snapshot.aspectRatio;
  state.fillMode = snapshot.fillMode;
  state.transform = { ...snapshot.transform };
  state.adjustments = { ...snapshot.adjustments };
  state.curves = {
    master: snapshot.curves.master.map((p) => ({ ...p })),
    red: snapshot.curves.red.map((p) => ({ ...p })),
    green: snapshot.curves.green.map((p) => ({ ...p })),
    blue: snapshot.curves.blue.map((p) => ({ ...p })),
  };
  state.photocard = {
    ...snapshot.photocard,
    shadow: { ...snapshot.photocard.shadow },
    logoFreePos: snapshot.photocard.logoFreePos ? { ...snapshot.photocard.logoFreePos } : null,
    reviewFreePos: snapshot.photocard.reviewFreePos ? { ...snapshot.photocard.reviewFreePos } : null,
  };
  state.normalLogo = {
    ...snapshot.normalLogo,
    shadow: { ...snapshot.normalLogo.shadow },
    freePosition: snapshot.normalLogo.freePosition ? { ...snapshot.normalLogo.freePosition } : null,
  };

  modeSelector.setMode(state.mode);
  tabBtnFrame.textContent = state.mode === "photocard" ? "Frame & Brand" : "Logo Placement";
  photocardControls.setSettings(state.photocard, state.customLogo);
  logoControls.setSettings(state.normalLogo, state.customLogo);
  controlsManager.setAspectRatio(state.aspectRatio);
  controlsManager.setFillMode(state.fillMode);
  controlsManager.setZoom(state.transform.zoom);
  controlsManager.setAdjustments(state.adjustments);
  curvesPanel.setCurves(state.curves);
  switchSidebarTab(activeSidebarTab);
  updateUIState();
  scheduleHistogramRefresh();
  scheduler.requestRender();
}

function performUndo(): void {
  const prev = history.undo();
  if (!prev) return;
  applySnapshot(prev);
  showToast("Undid last change", "info", 1400);
}

function performRedo(): void {
  const next = history.redo();
  if (!next) return;
  applySnapshot(next);
  showToast("Redid change", "info", 1400);
}

// Live Histogram Calculation (debounced)
function scheduleHistogramRefresh(): void {
  if (histogramTimer !== null) {
    window.clearTimeout(histogramTimer);
  }
  histogramTimer = window.setTimeout(() => {
    histogramTimer = null;
    if (!state.sourceImage) {
      curvesPanel.setHistogram(null);
      return;
    }
    const imgData = extractPreviewImageData(state, true, 240);
    curvesPanel.setHistogram(imgData ? computeHistogramFromImageData(imgData) : null);
  }, 60);
}

// Preload default Biqolpo logo assets
async function preloadLogos(): Promise<void> {
  try {
    const [defaultLogo, whiteLogo] = await Promise.all([
      loadLogoAsset(LOGO_PATHS.default, "biqolpo", "Biqolpo Logo"),
      loadLogoAsset(LOGO_PATHS.white, "biqolpo-white", "Biqolpo White Logo"),
    ]);

    state.logos.default = defaultLogo;
    state.logos.white = whiteLogo;

    if (!defaultLogo.loaded || !whiteLogo.loaded) {
      const missing: string[] = [];
      if (!defaultLogo.loaded) missing.push("default logo");
      if (!whiteLogo.loaded) missing.push("white logo");
      showToast(`Warning: failed to load ${missing.join(" and ")}.`, "error", 5500);
    }
  } catch (err) {
    console.error("Failed to preload logo assets:", err);
    showToast("Failed to preload brand logo assets.", "error", 5500);
  } finally {
    scheduler.requestRender();
  }
}
void preloadLogos();

// Custom Brand Logo Upload / Clear handlers
async function handleCustomLogoUpload(file: File): Promise<void> {
  try {
    const src = await loadSourceImage(file);
    if (state.customLogo?.bitmap && typeof (state.customLogo.bitmap as ImageBitmap).close === "function") {
      try {
        (state.customLogo.bitmap as ImageBitmap).close();
      } catch {}
    }
    state.customLogo = {
      id: "custom-logo",
      name: file.name,
      bitmap: src.bitmap,
      width: src.width,
      height: src.height,
      loaded: true,
    };
    state.photocard.useCustomLogo = true;
    state.normalLogo.useCustomLogo = true;
    photocardControls.setSettings(state.photocard, state.customLogo);
    logoControls.setSettings(state.normalLogo, state.customLogo);
    recordHistory();
    scheduler.requestRender();
    showToast(`Loaded brand logo "${file.name}"`, "success", 2500);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Could not load custom logo";
    showToast(msg, "error", 4500);
  }
}

function handleCustomLogoClear(): void {
  state.photocard.useCustomLogo = false;
  state.normalLogo.useCustomLogo = false;
  photocardControls.setSettings(state.photocard, state.customLogo);
  logoControls.setSettings(state.normalLogo, state.customLogo);
  recordHistory();
  scheduler.requestRender();
  showToast("Switched back to Biqolpo logo", "info", 2000);
}

// Mode Selector
const modeSelector = new ModeSelector({
  containerElement: modeSelectorContainer,
  initialMode: state.mode,
  onModeChange: (newMode: AppMode) => {
    state.mode = newMode;
    tabBtnFrame.textContent = newMode === "photocard" ? "Frame & Brand" : "Logo Placement";
    switchSidebarTab(activeSidebarTab);
    updateUIState();
    recordHistory();
    scheduler.requestRender();
  },
});

// PhotoCard Controls
const photocardControls = new PhotoCardControls({
  containerElement: photocardControlsContainer,
  initialSettings: state.photocard,
  onSettingsChange: (newSettings: PhotoCardSettings, coalesceKey?: string) => {
    state.photocard = newSettings;
    recordHistory(coalesceKey);
    scheduler.requestRender();
  },
  onCustomLogoUpload: (file) => void handleCustomLogoUpload(file),
  onCustomLogoClear: handleCustomLogoClear,
});

// Normal Logo Controls
const logoControls = new LogoControls({
  containerElement: logoControlsContainer,
  initialSettings: state.normalLogo,
  onSettingsChange: (newSettings: NormalLogoSettings, coalesceKey?: string) => {
    state.normalLogo = newSettings;
    recordHistory(coalesceKey);
    scheduler.requestRender();
  },
  onCustomLogoUpload: (file) => void handleCustomLogoUpload(file),
  onCustomLogoClear: handleCustomLogoClear,
});

// Curves Panel (with Live Histogram)
const curvesPanel = new CurvesPanel({
  containerElement: curvesContainer,
  initialCurves: state.curves,
  onCurvesChange: (newCurves: CurvesState, coalesceKey?: string) => {
    state.curves = newCurves;
    recordHistory(coalesceKey);
    scheduleHistogramRefresh();
    scheduler.requestRender();
  },
});

// Canvas Interaction (Pointer drag, split divider drag, magnetic center snap, wheel zoom)
new CanvasInteraction({
  canvas: previewCanvas,
  getState: () => state,
  onTransformChange: (newTransform: TransformState, coalesceKey?: string) => {
    state.transform = newTransform;
    updateHudZoomLabel();
    recordHistory(coalesceKey);
    scheduler.requestRender();
  },
  onZoomChange: (newZoom: number) => {
    controlsManager.setZoom(newZoom);
    updateHudZoomLabel();
  },
  onLogoFreePositionChange: (pos, coalesceKey) => {
    if (state.mode === "logo-only") {
      state.normalLogo.freePosition = pos;
      logoControls.setFreePosition(pos.xPercent, pos.yPercent, false);
    } else if (state.mode === "photocard") {
      state.photocard.logoFreePos = pos;
      photocardControls.setLogoFreePosition(pos);
    }
    recordHistory(coalesceKey);
    scheduler.requestRender();
  },
  onReviewFreePositionChange: (pos, coalesceKey) => {
    if (state.mode === "photocard") {
      state.photocard.reviewFreePos = pos;
      photocardControls.setReviewFreePosition(pos);
    }
    recordHistory(coalesceKey);
    scheduler.requestRender();
  },
  onCompareSplitChange: (splitPercent) => {
    state.compareSplit = splitPercent;
    scheduler.requestRender();
  },
  onSnapGuidesChange: (guides: SnapGuidesState) => {
    state.snapGuides = guides;
    scheduler.requestRender();
  },
});

// Controls Manager (Tab 2 Light & Color + Pinned Export Footer)
const controlsManager = new ControlsManager({
  containerElement: adjustmentsContainer,
  exportContainerElement: exportContainer,
  initialAdjustments: state.adjustments,
  initialTransform: state.transform,
  initialAspectRatio: state.aspectRatio,
  initialFillMode: state.fillMode,
  initialSavedPresets: loadUserPresets(),
  onAdjustmentsChange: (newAdjustments: PhotoAdjustments, coalesceKey?: string) => {
    state.adjustments = newAdjustments;
    recordHistory(coalesceKey);
    scheduleHistogramRefresh();
    scheduler.requestRender();
  },
  onZoomChange: (newZoom: number, coalesceKey?: string) => {
    state.transform.zoom = newZoom;
    if (state.sourceImage) {
      const geo = calculatePhotoGeometry(
        state.sourceImage.width,
        state.sourceImage.height,
        state.transform,
        state.aspectRatio,
        state.fillMode
      );
      state.transform.panX = geo.clampedPanX;
      state.transform.panY = geo.clampedPanY;
    }
    updateHudZoomLabel();
    recordHistory(coalesceKey);
    scheduler.requestRender();
  },
  onAspectRatioChange: (ratio: AspectRatioPreset) => {
    state.aspectRatio = ratio;
    state.transform = { ...DEFAULT_TRANSFORM };
    controlsManager.setZoom(1.0);
    updateUIState();
    recordHistory();
    scheduleHistogramRefresh();
    scheduler.requestRender();
  },
  onFillModeChange: (fillMode: CanvasFillMode) => {
    state.fillMode = fillMode;
    state.transform = { ...DEFAULT_TRANSFORM };
    controlsManager.setZoom(1.0);
    updateUIState();
    recordHistory();
    scheduleHistogramRefresh();
    scheduler.requestRender();
  },
  onAutoEnhance: () => {
    if (!state.sourceImage) return;
    const rawData = extractPreviewImageData(state, false, 320);
    if (!rawData) return;
    const proposed = computeAutoEnhanceAdjustments(rawData);
    state.adjustments = proposed;
    controlsManager.setAdjustments(proposed);
    recordHistory();
    scheduleHistogramRefresh();
    scheduler.requestRender();
    showToast("Auto-Enhanced exposure, contrast & color balance", "success", 2400);
  },
  onApplyColorPreset: (preset: ColorPreset) => {
    state.adjustments = { ...preset.adjustments };
    const nextCurves = createDefaultCurves();
    if (preset.curves) {
      if (preset.curves.master) nextCurves.master = preset.curves.master.map((p) => ({ ...p }));
      if (preset.curves.red) nextCurves.red = preset.curves.red.map((p) => ({ ...p }));
      if (preset.curves.green) nextCurves.green = preset.curves.green.map((p) => ({ ...p }));
      if (preset.curves.blue) nextCurves.blue = preset.curves.blue.map((p) => ({ ...p }));
    }
    state.curves = nextCurves;
    controlsManager.setAdjustments(state.adjustments);
    curvesPanel.setCurves(state.curves);
    recordHistory();
    scheduleHistogramRefresh();
    scheduler.requestRender();
    showToast(`Applied "${preset.name}" preset`, "info", 1600);
  },
  onSaveUserPreset: (name: string) => {
    saveUserPreset(name, {
      mode: state.mode,
      aspectRatio: state.aspectRatio,
      fillMode: state.fillMode,
      adjustments: state.adjustments,
      curves: state.curves,
      photocard: state.photocard,
      normalLogo: state.normalLogo,
    });
    const updated = loadUserPresets();
    controlsManager.setSavedPresets(updated);
    showToast(`Saved preset "${name}"`, "success", 2200);
  },
  onApplyUserPreset: (presetId: string) => {
    const preset = loadUserPresets().find((p) => p.id === presetId);
    if (!preset) return;
    applySnapshot({
      mode: preset.mode,
      aspectRatio: preset.aspectRatio,
      fillMode: preset.fillMode,
      transform: state.transform,
      adjustments: preset.adjustments,
      curves: preset.curves,
      photocard: preset.photocard,
      normalLogo: preset.normalLogo,
    });
    recordHistory();
    showToast(`Applied saved preset "${preset.name}"`, "success", 2000);
  },
  onDeleteUserPreset: (presetId: string) => {
    const updated = deleteUserPreset(presetId);
    controlsManager.setSavedPresets(updated);
    showToast("Preset removed", "info", 1600);
  },
  onReset: () => {
    state.aspectRatio = "original";
    state.fillMode = "cover";
    state.transform = { ...DEFAULT_TRANSFORM };
    state.adjustments = { ...DEFAULT_ADJUSTMENTS };
    state.curves = createDefaultCurves();
    curvesPanel.setCurves(state.curves);
    photocardControls.reset();
    logoControls.reset();
    updateUIState();
    recordHistory();
    scheduleHistogramRefresh();
    scheduler.requestRender();
    showToast("All adjustments, curves, and composition reset", "info", 2000);
  },
  onExport: async (exportOptions: ExportOptions) => {
    await handleExport(exportOptions);
  },
  onCopyToClipboard: () => void handleCopyToClipboard(),
  onExportBatchZip: (exportOptions: ExportOptions) => void handleBatchZipExport(exportOptions),
});

// Sidebar Tabs Controller
function switchSidebarTab(tab: SidebarTab): void {
  activeSidebarTab = tab;
  sidebarTabsContainer.querySelectorAll(".sidebar-tab-btn").forEach((btn) => {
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

sidebarTabsContainer.querySelectorAll(".sidebar-tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.getAttribute("data-tab") as SidebarTab;
    if (tab) switchSidebarTab(tab);
  });
});

switchSidebarTab("frame");

// Batch Queue & Image Loading helpers
function setActiveImage(img: SourceImage): void {
  state.sourceImage = img;
  state.transform = { ...DEFAULT_TRANSFORM };
  controlsManager.setZoom(1.0);
  updateUIState();
  scheduleHistogramRefresh();
  scheduler.requestRender();
}

function clearBatchQueue(disposeActive = false): void {
  for (const item of state.batchItems) {
    if (disposeActive || item.image !== state.sourceImage) {
      disposeSourceImage(item.image);
    }
  }
  state.batchItems = [];
  state.activeBatchId = null;
  renderBatchFilmstrip();
}

function renderBatchFilmstrip(): void {
  const count = state.batchItems.length;
  batchFilmstrip.classList.toggle("hidden", count < 2);
  batchCountLabel.textContent = `Batch Queue (${count})`;
  controlsManager.setBatchCount(count, isBatchExporting);

  if (count < 2) {
    batchThumbsRow.innerHTML = "";
    return;
  }

  batchThumbsRow.innerHTML = state.batchItems
    .map(
      (item) => `
        <div class="batch-thumb-item ${item.id === state.activeBatchId ? "active" : ""}" data-batch-id="${item.id}" title="${item.image.filename}">
          <img src="${item.thumbnailUrl}" alt="${item.image.filename}" />
          <button type="button" class="batch-thumb-remove" data-remove-id="${item.id}" aria-label="Remove ${item.image.filename}">×</button>
        </div>
      `
    )
    .join("");

  batchThumbsRow.querySelectorAll(".batch-thumb-item").forEach((el) => {
    el.addEventListener("click", (e) => {
      if ((e.target as HTMLElement)?.closest(".batch-thumb-remove")) return;
      const id = el.getAttribute("data-batch-id");
      const target = state.batchItems.find((b) => b.id === id);
      if (!target) return;
      state.activeBatchId = target.id;
      setActiveImage(target.image);
      renderBatchFilmstrip();
    });
  });

  batchThumbsRow.querySelectorAll(".batch-thumb-remove").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-remove-id");
      const idx = state.batchItems.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const [removed] = state.batchItems.splice(idx, 1);
      disposeSourceImage(removed.image);

      if (state.batchItems.length === 0) {
        state.sourceImage = null;
        state.activeBatchId = null;
      } else if (state.activeBatchId === id) {
        const next = state.batchItems[Math.min(idx, state.batchItems.length - 1)];
        state.activeBatchId = next.id;
        setActiveImage(next.image);
      }
      renderBatchFilmstrip();
      updateUIState();
      scheduler.requestRender();
    });
  });
}

async function handleIncomingFiles(files: File[], appendToBatch = false): Promise<void> {
  if (files.length === 0) return;

  const decoded: BatchPhotoItem[] = [];
  let failed = 0;

  for (const file of files) {
    try {
      const img = await loadSourceImage(file);
      decoded.push({
        id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        image: img,
        thumbnailUrl: createThumbnailDataUrl(img, 112),
      });
    } catch (err: unknown) {
      failed++;
      const msg = err instanceof Error ? err.message : `Failed to load ${file.name}`;
      showToast(msg, "error", 4500);
    }
  }

  if (decoded.length === 0) return;

  if (appendToBatch) {
    // Seed current single image into batch queue if it wasn't queued yet
    if (state.batchItems.length === 0 && state.sourceImage) {
      const existingId = `batch-init-${Date.now()}`;
      state.batchItems.push({
        id: existingId,
        image: state.sourceImage,
        thumbnailUrl: createThumbnailDataUrl(state.sourceImage, 112),
      });
      state.activeBatchId = existingId;
    }
    state.batchItems.push(...decoded);
    const latest = decoded[0];
    state.activeBatchId = latest.id;
    setActiveImage(latest.image);
    renderBatchFilmstrip();
    showToast(`Added ${decoded.length} photo${decoded.length > 1 ? "s" : ""} to batch queue`, "success", 2800);
    return;
  }

  if (decoded.length === 1) {
    const previousSource = state.sourceImage;
    clearBatchQueue(true);
    if (previousSource && !state.batchItems.some((b) => b.image === previousSource)) {
      disposeSourceImage(previousSource);
    }
    setActiveImage(decoded[0].image);
    history.clear(captureSnapshot());
    renderBatchFilmstrip();
    showToast(`Loaded "${decoded[0].image.filename}" (${decoded[0].image.width} × ${decoded[0].image.height} px)`, "success", 2800);
  } else {
    clearBatchQueue(true);
    state.batchItems = decoded;
    state.activeBatchId = decoded[0].id;
    setActiveImage(decoded[0].image);
    history.clear(captureSnapshot());
    renderBatchFilmstrip();
    showToast(
      `Loaded batch of ${decoded.length} photos${failed > 0 ? ` (${failed} skipped)` : ""}`,
      "success",
      3200
    );
  }
}

// Upload Manager
const uploadManager = new UploadManager({
  dropzoneElement: dropzone,
  fileInputElement: fileInput,
  workspaceDropElement: previewWrapper,
  onImageLoaded: (image: SourceImage) => {
    setActiveImage(image);
    history.clear(captureSnapshot());
    showToast(`Loaded "${image.filename}" (${image.width} × ${image.height} px)`, "success");
  },
  onFilesSelected: (files: File[]) => {
    void handleIncomingFiles(files, false);
  },
  onError: (error: string) => {
    showToast(error, "error", 5000);
  },
});

// Sample Photos on Dropzone
dropzone.querySelectorAll("[data-sample-id]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const sampleId = btn.getAttribute("data-sample-id");
    if (!sampleId) return;
    void (async () => {
      try {
        const sampleImg = await generateSampleSourceImage(sampleId);
        clearBatchQueue(true);
        setActiveImage(sampleImg);
        history.clear(captureSnapshot());
        renderBatchFilmstrip();
        showToast(`Loaded sample studio photo (${sampleImg.width} × ${sampleImg.height} px)`, "success", 2400);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load sample photo";
        showToast(msg, "error", 4000);
      }
    })();
  });
});

// Batch add / clear buttons
btnAddBatch.addEventListener("click", () => batchAddInput.click());
btnBatchAddMore.addEventListener("click", () => batchAddInput.click());
batchAddInput.addEventListener("change", () => {
  if (batchAddInput.files && batchAddInput.files.length > 0) {
    void handleIncomingFiles(Array.from(batchAddInput.files), true);
  }
  batchAddInput.value = "";
});

btnBatchClear.addEventListener("click", () => {
  if (state.batchItems.length === 0) return;
  const active = state.sourceImage;
  for (const item of state.batchItems) {
    if (item.image !== active) {
      disposeSourceImage(item.image);
    }
  }
  state.batchItems = [];
  state.activeBatchId = null;
  renderBatchFilmstrip();
  showToast("Cleared batch queue (kept current photo)", "info", 2000);
});

function triggerRemovePhoto(): void {
  hideContextMenu();
  uploadManager.removeImage();
  clearBatchQueue(true);
  if (state.sourceImage) {
    disposeSourceImage(state.sourceImage);
  }
  state.sourceImage = null;
  state.compareMode = "off";
  state.transform = { ...DEFAULT_TRANSFORM };
  controlsManager.setZoom(1.0);
  updateUIState();
  scheduleHistogramRefresh();
  scheduler.requestRender();
  showToast("Photo removed", "info", 1800);
}

btnReplacePhoto.addEventListener("click", () => fileInput.click());
btnRemovePhoto.addEventListener("click", () => triggerRemovePhoto());

// Floating HUD Controls
function updateHudZoomLabel(): void {
  btnHudZoomFit.textContent = `${Math.round(state.transform.zoom * 100)}%`;
}

function adjustZoomBy(delta: number): void {
  if (!state.sourceImage) return;
  const nextZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round((state.transform.zoom + delta) * 100) / 100));
  const geo = calculatePhotoGeometry(
    state.sourceImage.width,
    state.sourceImage.height,
    { zoom: nextZoom, panX: state.transform.panX, panY: state.transform.panY },
    state.aspectRatio,
    state.fillMode
  );
  state.transform = { zoom: nextZoom, panX: geo.clampedPanX, panY: geo.clampedPanY };
  controlsManager.setZoom(nextZoom);
  updateHudZoomLabel();
  recordHistory("zoom");
  scheduler.requestRender();
}

btnUndo.addEventListener("click", performUndo);
btnRedo.addEventListener("click", performRedo);
btnHudZoomOut.addEventListener("click", () => adjustZoomBy(-0.25));
btnHudZoomIn.addEventListener("click", () => adjustZoomBy(0.25));
btnHudZoomFit.addEventListener("click", () => {
  state.transform = { ...DEFAULT_TRANSFORM };
  controlsManager.setZoom(1.0);
  updateHudZoomLabel();
  recordHistory();
  scheduler.requestRender();
});

btnHudCompare.addEventListener("click", () => {
  const next: CompareMode = state.compareMode === "split" ? "off" : "split";
  state.compareMode = next;
  btnHudCompare.classList.toggle("active", next === "split");
  btnHudCompare.setAttribute("aria-pressed", next === "split" ? "true" : "false");
  scheduler.requestRender();
});

const startHoldOriginal = (): void => {
  if (!state.sourceImage || isSpaceHeld) return;
  compareModeBeforeSpace = state.compareMode;
  state.compareMode = "hold-original";
  btnHudHoldOriginal.classList.add("active");
  scheduler.requestRender();
};

const endHoldOriginal = (): void => {
  if (compareModeBeforeSpace === null) return;
  state.compareMode = compareModeBeforeSpace;
  compareModeBeforeSpace = null;
  btnHudHoldOriginal.classList.remove("active");
  scheduler.requestRender();
};

btnHudHoldOriginal.addEventListener("pointerdown", startHoldOriginal);
window.addEventListener("pointerup", endHoldOriginal);
btnHudHoldOriginal.addEventListener("pointerleave", endHoldOriginal);

// Theme Toggle
btnThemeToggle.addEventListener("click", () => {
  currentTheme = currentTheme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = currentTheme;
  saveTheme(currentTheme);
  updateThemeIcon();
  curvesPanel.refreshTheme();
});

// Shortcuts Modal
function toggleShortcutsModal(force?: boolean): void {
  const shouldOpen = force !== undefined ? force : shortcutsModal.classList.contains("hidden");
  shortcutsModal.classList.toggle("hidden", !shouldOpen);
}

btnShortcuts.addEventListener("click", () => toggleShortcutsModal());
btnCloseShortcuts.addEventListener("click", () => toggleShortcutsModal(false));
shortcutsModal.addEventListener("click", (e) => {
  if (e.target === shortcutsModal) toggleShortcutsModal(false);
});

// Right-Click Context Menu
function hideContextMenu(): void {
  canvasContextMenu.classList.add("hidden");
}

previewWrapper.addEventListener("contextmenu", (e: MouseEvent) => {
  if (!state.sourceImage || !state.sourceImage.bitmap) return;
  e.preventDefault();

  const rect = previewWrapper.getBoundingClientRect();
  const menuW = 230;
  const menuH = 220;
  let left = e.clientX - rect.left;
  let top = e.clientY - rect.top;

  if (left + menuW > rect.width - 12) left = Math.max(12, rect.width - menuW - 12);
  if (top + menuH > rect.height - 12) top = Math.max(12, rect.height - menuH - 12);

  ctxMenuDimensions.textContent = `${state.sourceImage.filename} (${state.sourceImage.width} × ${state.sourceImage.height})`;
  canvasContextMenu.style.left = `${left}px`;
  canvasContextMenu.style.top = `${top}px`;
  canvasContextMenu.classList.remove("hidden");
});

ctxReplacePhoto.addEventListener("click", () => {
  hideContextMenu();
  fileInput.click();
});
ctxCopyImage.addEventListener("click", () => {
  hideContextMenu();
  void handleCopyToClipboard();
});
ctxResetFraming.addEventListener("click", () => {
  hideContextMenu();
  state.transform = { ...DEFAULT_TRANSFORM };
  state.adjustments = { ...DEFAULT_ADJUSTMENTS };
  state.curves = createDefaultCurves();
  controlsManager.resetAll();
  curvesPanel.setCurves(state.curves);
  recordHistory();
  scheduleHistogramRefresh();
  scheduler.requestRender();
  showToast("Framing and adjustments reset", "info", 2000);
});
ctxQuickExport.addEventListener("click", () => {
  hideContextMenu();
  void handleExport(controlsManager.getExportOptions());
});
ctxRemovePhoto.addEventListener("click", () => triggerRemovePhoto());

window.addEventListener("click", (e: MouseEvent) => {
  if (!canvasContextMenu.classList.contains("hidden") && !canvasContextMenu.contains(e.target as Node)) {
    hideContextMenu();
  }
});

// Global Keyboard Shortcuts
function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

window.addEventListener("keydown", (e: KeyboardEvent) => {
  if (e.key === "Escape") {
    hideContextMenu();
    toggleShortcutsModal(false);
    return;
  }

  const typing = isTypingElement(e.target);

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) {
    e.preventDefault();
    if (e.shiftKey) performRedo();
    else performUndo();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !typing) {
    e.preventDefault();
    performRedo();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (state.sourceImage) {
      void handleExport(controlsManager.getExportOptions());
    }
    return;
  }

  if (typing) return;

  if (e.key === "?") {
    e.preventDefault();
    toggleShortcutsModal();
    return;
  }

  if (e.key === " " && state.sourceImage && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    if (!isSpaceHeld) {
      isSpaceHeld = true;
      startHoldOriginal();
    }
    return;
  }

  if (state.sourceImage) {
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      adjustZoomBy(0.25);
    } else if (e.key === "-") {
      e.preventDefault();
      adjustZoomBy(-0.25);
    } else if (e.key === "0") {
      e.preventDefault();
      state.transform = { ...DEFAULT_TRANSFORM };
      controlsManager.setZoom(1.0);
      updateHudZoomLabel();
      recordHistory();
      scheduler.requestRender();
    }
  }
});

window.addEventListener("keyup", (e: KeyboardEvent) => {
  if (e.key === " " && isSpaceHeld) {
    isSpaceHeld = false;
    endHoldOriginal();
  }
});

function updateUIState(): void {
  const hasImage = Boolean(state.sourceImage && state.sourceImage.bitmap);

  if (hasImage && state.sourceImage) {
    const geo = calculatePhotoGeometry(
      state.sourceImage.width,
      state.sourceImage.height,
      state.transform,
      state.aspectRatio,
      state.fillMode
    );
    dropzone.classList.add("hidden");
    canvasToolbar.classList.remove("hidden");
    canvasHud.classList.remove("hidden");
    const modeName = state.mode === "photocard" ? "PhotoCard" : "Logo";
    canvasInfoBadge.textContent = `${geo.outputWidth} × ${geo.outputHeight} px • ${modeName}`;
    updateHudZoomLabel();

    btnHudCompare.classList.toggle("active", state.compareMode === "split");
    btnHudCompare.setAttribute("aria-pressed", state.compareMode === "split" ? "true" : "false");

    controlsManager.updateExportState(
      true,
      geo.outputWidth,
      geo.outputHeight,
      state.isExporting,
      state.mode
    );
  } else {
    dropzone.classList.remove("hidden");
    canvasToolbar.classList.add("hidden");
    canvasHud.classList.add("hidden");
    hideContextMenu();
    controlsManager.updateExportState(false, undefined, undefined, state.isExporting, state.mode);
  }
}

// Single Export Handler
async function handleExport(exportOptions?: ExportOptions): Promise<void> {
  if (state.isExporting || isBatchExporting) return;
  if (!state.sourceImage) {
    showToast("Please upload a photo before exporting", "error");
    return;
  }

  const opts = exportOptions ?? controlsManager.getExportOptions();
  const fmtUpper = opts.format === "jpeg" ? "JPG" : opts.format.toUpperCase();

  try {
    state.isExporting = true;
    updateUIState();

    const blob = await compileHighResolutionExport(state, undefined, opts);
    const effectiveFormat: ExportFormat =
      blob.type === "image/jpeg" ? "jpeg" : blob.type === "image/webp" ? "webp" : "png";
    const filename = generateExportFilename(state.mode, state, effectiveFormat);
    triggerBlobDownload(blob, filename);

    if (effectiveFormat !== opts.format) {
      const actualLabel = effectiveFormat === "jpeg" ? "JPG" : effectiveFormat.toUpperCase();
      showToast(`Browser fell back from ${fmtUpper} to ${actualLabel}. Exported "${filename}".`, "info", 4500);
    } else {
      showToast(`Exported "${filename}"`, "success", 3200);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Export failed";
    showToast(`Export error: ${msg}`, "error", 5500);
  } finally {
    state.isExporting = false;
    updateUIState();
  }
}

// Copy to Clipboard Handler
async function handleCopyToClipboard(): Promise<void> {
  if (!state.sourceImage || state.isExporting) return;
  try {
    await copyHighResolutionToClipboard(state);
    showToast("Copied full-resolution image to clipboard!", "success", 2800);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Clipboard copy failed";
    showToast(msg, "error", 4500);
  }
}

// Batch ZIP Export Handler
async function handleBatchZipExport(exportOptions: ExportOptions): Promise<void> {
  if (isBatchExporting || state.batchItems.length < 2) return;
  isBatchExporting = true;
  const total = state.batchItems.length;
  controlsManager.setBatchCount(total, true, `Rendering 1/${total}...`);
  updateUIState();

  try {
    const entries: Array<{ name: string; blob: Blob }> = [];
    for (let i = 0; i < total; i++) {
      const item = state.batchItems[i];
      controlsManager.setBatchCount(total, true, `Rendering ${i + 1}/${total}...`);

      const tempState: EditorState = {
        ...state,
        sourceImage: item.image,
        transform: { ...DEFAULT_TRANSFORM },
      };

      const blob = await compileHighResolutionExport(tempState, undefined, exportOptions);
      const effectiveFormat: ExportFormat =
        blob.type === "image/jpeg" ? "jpeg" : blob.type === "image/webp" ? "webp" : "png";
      const ext = effectiveFormat === "jpeg" ? "jpg" : effectiveFormat;
      const baseName = item.image.filename.replace(/\.[^.]+$/, "").replace(/[^\w\-]+/g, "_") || `photo-${i + 1}`;
      entries.push({
        name: `${String(i + 1).padStart(2, "0")}-${baseName}.${ext}`,
        blob,
      });
    }

    controlsManager.setBatchCount(total, true, "Packing ZIP...");
    const zipBlob = await buildZipBlob(entries);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const zipName = `photocard-batch-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.zip`;
    triggerBlobDownload(zipBlob, zipName);
    showToast(`Exported ${total} photos to "${zipName}"`, "success", 4200);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Batch ZIP export failed";
    showToast(`Batch export error: ${msg}`, "error", 5500);
  } finally {
    isBatchExporting = false;
    controlsManager.setBatchCount(state.batchItems.length, false);
    updateUIState();
  }
}

// Responsive canvas observer
const resizeObserver = new ResizeObserver(() => {
  scheduler.requestRender();
});
resizeObserver.observe(previewWrapper);
