import type { CurvesState, PhotoAdjustments } from "../types/index.ts";
import { getCachedCurveLUT, isCurveIdentity } from "./curves.ts";

export interface ColorPipelineTables {
  precomposedR: Uint8ClampedArray; // 256-entry combined Master + R curve + Tonal LUT
  precomposedG: Uint8ClampedArray; // 256-entry combined Master + G curve + Tonal LUT
  precomposedB: Uint8ClampedArray; // 256-entry combined Master + B curve + Tonal LUT
  warmthR: number;
  warmthG: number;
  warmthB: number;
  tintR: number;
  tintG: number;
  tintB: number;
  saturationFactor: number;
  hasAdjustments: boolean;
}

// Global cached tables
let cachedKey = "";
let cachedResult: ColorPipelineTables | null = null;

/**
 * Builds or retrieves the precomposed color pipeline lookup tables.
 */
export function getColorPipelineTables(
  adj: PhotoAdjustments,
  curves: CurvesState
): ColorPipelineTables {
  // Generate cache key
  const curvesKey = `M:${curves.master.map((p) => `${p.x},${p.y}`).join(",")}|R:${curves.red.map((p) => `${p.x},${p.y}`).join(",")}|G:${curves.green.map((p) => `${p.x},${p.y}`).join(",")}|B:${curves.blue.map((p) => `${p.x},${p.y}`).join(",")}`;
  const adjKey = `${adj.brightness}_${adj.contrast}_${adj.saturation}_${adj.warmth}_${adj.tint}_${adj.shadows}_${adj.midtones}_${adj.highlights}`;
  const fullKey = `${adjKey}__${curvesKey}`;

  if (cachedResult && cachedKey === fullKey) {
    return cachedResult;
  }

  // 1. Evaluate RGB Curves
  const masterLUT = getCachedCurveLUT("master", curves.master);
  const redLUT = getCachedCurveLUT("red", curves.red);
  const greenLUT = getCachedCurveLUT("green", curves.green);
  const blueLUT = getCachedCurveLUT("blue", curves.blue);

  // 2. Generate Tonal LUT (Brightness, Contrast, Shadows, Midtones, Highlights)
  const toneLUT = new Uint8ClampedArray(256);
  const b = adj.brightness / 100;
  const c = adj.contrast / 100;
  const s = adj.shadows / 100;
  const m = adj.midtones / 100;
  const h = adj.highlights / 100;

  const contrastFactor = c >= 0 ? 1 + c * 1.5 : 1 / (1 - c * 0.75);

  for (let i = 0; i < 256; i++) {
    let norm = i / 255;

    // Shadows
    if (s !== 0 && norm < 0.65) {
      const shadowWeight = Math.pow(Math.cos((norm / 0.65) * (Math.PI / 2)), 2);
      norm += s * 0.35 * shadowWeight;
    }

    // Highlights
    if (h !== 0 && norm > 0.35) {
      const highlightWeight = Math.pow(Math.sin(((norm - 0.35) / 0.65) * (Math.PI / 2)), 2);
      norm += h * 0.35 * highlightWeight;
    }

    // Midtones
    if (m !== 0) {
      const midtoneWeight = Math.sin(norm * Math.PI);
      norm += m * 0.3 * midtoneWeight;
    }

    // Brightness
    if (b !== 0) {
      norm += b * 0.3;
    }

    // Contrast
    if (c !== 0) {
      norm = (norm - 0.5) * contrastFactor + 0.5;
    }

    toneLUT[i] = Math.round(Math.min(Math.max(norm * 255, 0), 255));
  }

  // 3. Precompose Curves + Tonal LUT into 3 fast per-channel arrays
  const precomposedR = new Uint8ClampedArray(256);
  const precomposedG = new Uint8ClampedArray(256);
  const precomposedB = new Uint8ClampedArray(256);

  for (let i = 0; i < 256; i++) {
    const afterMaster = masterLUT[i];
    precomposedR[i] = toneLUT[redLUT[afterMaster]];
    precomposedG[i] = toneLUT[greenLUT[afterMaster]];
    precomposedB[i] = toneLUT[blueLUT[afterMaster]];
  }

  // 4. Color temperature & Tint
  const warmth = adj.warmth / 100;
  const tint = adj.tint / 100;

  const warmthR = warmth * 28;
  const warmthG = warmth * 6;
  const warmthB = -warmth * 30;

  const tintR = tint * 16;
  const tintG = -tint * 26;
  const tintB = tint * 16;

  const saturationFactor = 1 + adj.saturation / 100;

  const hasAdjustments =
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.saturation !== 0 ||
    adj.warmth !== 0 ||
    adj.tint !== 0 ||
    adj.shadows !== 0 ||
    adj.midtones !== 0 ||
    adj.highlights !== 0 ||
    !isCurveIdentity(curves.master) ||
    !isCurveIdentity(curves.red) ||
    !isCurveIdentity(curves.green) ||
    !isCurveIdentity(curves.blue);

  const result: ColorPipelineTables = {
    precomposedR,
    precomposedG,
    precomposedB,
    warmthR,
    warmthG,
    warmthB,
    tintR,
    tintG,
    tintB,
    saturationFactor,
    hasAdjustments,
  };

  cachedKey = fullKey;
  cachedResult = result;
  return result;
}

/**
 * Applies the entire color & curves enhancement pipeline directly to an ImageData in-place.
 */
export function applyColorPipelineToImageData(
  imageData: ImageData,
  tables: ColorPipelineTables
): void {
  if (!tables.hasAdjustments) return;

  const { precomposedR, precomposedG, precomposedB, warmthR, warmthG, warmthB, tintR, tintG, tintB, saturationFactor } = tables;
  const data = imageData.data;
  const len = data.length;

  const deltaR = warmthR + tintR;
  const deltaG = warmthG + tintG;
  const deltaB = warmthB + tintB;
  const needsColorShift = deltaR !== 0 || deltaG !== 0 || deltaB !== 0;
  const needsSaturation = saturationFactor !== 1;

  for (let i = 0; i < len; i += 4) {
    // 1. Precomposed Curves + Tonal LUT in 1 step
    let r = precomposedR[data[i]];
    let g = precomposedG[data[i + 1]];
    let b = precomposedB[data[i + 2]];

    // 2. Warmth & Tint shifts
    if (needsColorShift) {
      r = Math.min(Math.max(r + deltaR, 0), 255);
      g = Math.min(Math.max(g + deltaG, 0), 255);
      b = Math.min(Math.max(b + deltaB, 0), 255);
    }

    // 3. Saturation adjustment
    if (needsSaturation) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = Math.min(Math.max(lum + saturationFactor * (r - lum), 0), 255);
      g = Math.min(Math.max(lum + saturationFactor * (g - lum), 0), 255);
      b = Math.min(Math.max(lum + saturationFactor * (b - lum), 0), 255);
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    // data[i+3] alpha preserved
  }
}
