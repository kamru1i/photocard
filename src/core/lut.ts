import type { PhotoAdjustments } from "../types/index.ts";

export interface ToneTables {
  toneLUT: Uint8ClampedArray; // 256 values: maps input intensity [0..255] -> adjusted [0..255]
  warmthR: number;
  warmthG: number;
  warmthB: number;
  tintR: number;
  tintG: number;
  tintB: number;
  saturationFactor: number;
  hasAdjustments: boolean;
}

// Global cache for the last computed tone tables
let cachedKey = "";
let cachedTables: ToneTables | null = null;

/**
 * Creates or retrieves the cached tone mapping structures for the current adjustments.
 */
export function getToneTables(adj: PhotoAdjustments): ToneTables {
  const key = `${adj.brightness}_${adj.contrast}_${adj.saturation}_${adj.warmth}_${adj.tint}_${adj.shadows}_${adj.midtones}_${adj.highlights}`;

  if (cachedTables && cachedKey === key) {
    return cachedTables;
  }

  const toneLUT = new Uint8ClampedArray(256);

  // Normalize adjustments to [-1, 1]
  const b = adj.brightness / 100;
  const c = adj.contrast / 100;
  const s = adj.shadows / 100;
  const m = adj.midtones / 100;
  const h = adj.highlights / 100;

  // Contrast multiplier
  // contrast > 0: steepen around 0.5; contrast < 0: flatten
  const contrastFactor = c >= 0 ? 1 + c * 1.5 : 1 / (1 - c * 0.75);

  // Generate 256-value tone curve mapping
  for (let i = 0; i < 256; i++) {
    let norm = i / 255;

    // 1. Shadows adjustment: primarily affects norm in [0, 0.6]
    if (s !== 0 && norm < 0.65) {
      // Smooth cosine falloff from 1 at norm=0 to 0 at norm=0.65
      const shadowWeight = Math.pow(Math.cos((norm / 0.65) * (Math.PI / 2)), 2);
      norm += s * 0.35 * shadowWeight;
    }

    // 2. Highlights adjustment: primarily affects norm in [0.35, 1.0]
    if (h !== 0 && norm > 0.35) {
      // Smooth cosine rise from 0 at norm=0.35 to 1 at norm=1.0
      const highlightWeight = Math.pow(Math.sin(((norm - 0.35) / 0.65) * (Math.PI / 2)), 2);
      norm += h * 0.35 * highlightWeight;
    }

    // 3. Midtones adjustment: bell curve centered at norm = 0.5
    if (m !== 0) {
      const midtoneWeight = Math.sin(norm * Math.PI);
      norm += m * 0.3 * midtoneWeight;
    }

    // 4. Brightness adjustment (smooth linear shift)
    if (b !== 0) {
      norm += b * 0.3;
    }

    // 5. Contrast adjustment (pivot around midpoint 0.5)
    if (c !== 0) {
      norm = (norm - 0.5) * contrastFactor + 0.5;
    }

    // Clamp and map back to [0, 255]
    toneLUT[i] = Math.round(Math.min(Math.max(norm * 255, 0), 255));
  }

  // Color temperature (warmth) and tint offsets
  const warmth = adj.warmth / 100;
  const tint = adj.tint / 100;

  // Warmth: warmer = +Red, -Blue, slight +Green
  const warmthR = warmth * 28;
  const warmthG = warmth * 6;
  const warmthB = -warmth * 30;

  // Tint: magenta = +Red, -Green, +Blue; green = -Red, +Green, -Blue
  const tintR = tint * 16;
  const tintG = -tint * 26;
  const tintB = tint * 16;

  // Saturation factor: 0 = desaturated, 1 = normal, 2 = 2x saturated
  const saturationFactor = 1 + adj.saturation / 100;

  const hasAdjustments =
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.saturation !== 0 ||
    adj.warmth !== 0 ||
    adj.tint !== 0 ||
    adj.shadows !== 0 ||
    adj.midtones !== 0 ||
    adj.highlights !== 0;

  const tables: ToneTables = {
    toneLUT,
    warmthR,
    warmthG,
    warmthB,
    tintR,
    tintG,
    tintB,
    saturationFactor,
    hasAdjustments,
  };

  cachedKey = key;
  cachedTables = tables;
  return tables;
}

/**
 * Applies the tone adjustments directly to ImageData in-place.
 * High performance typed array traversal using 32-bit pixel access.
 */
export function applyToneAdjustmentsToImageData(
  imageData: ImageData,
  tables: ToneTables
): void {
  if (!tables.hasAdjustments) {
    return;
  }

  const { toneLUT, warmthR, warmthG, warmthB, tintR, tintG, tintB, saturationFactor } = tables;
  const data = imageData.data;
  const len = data.length;

  const deltaR = warmthR + tintR;
  const deltaG = warmthG + tintG;
  const deltaB = warmthB + tintB;
  const needsColorShift = deltaR !== 0 || deltaG !== 0 || deltaB !== 0;
  const needsSaturation = saturationFactor !== 1;

  for (let i = 0; i < len; i += 4) {
    // 1. Tonal adjustments via LUT
    let r = toneLUT[data[i]];
    let g = toneLUT[data[i + 1]];
    let b = toneLUT[data[i + 2]];

    // 2. Warmth & Tint shifts
    if (needsColorShift) {
      r = Math.min(Math.max(r + deltaR, 0), 255);
      g = Math.min(Math.max(g + deltaG, 0), 255);
      b = Math.min(Math.max(b + deltaB, 0), 255);
    }

    // 3. Saturation adjustment
    if (needsSaturation) {
      // Standard Rec. 709 luminance
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = Math.min(Math.max(lum + saturationFactor * (r - lum), 0), 255);
      g = Math.min(Math.max(lum + saturationFactor * (g - lum), 0), 255);
      b = Math.min(Math.max(lum + saturationFactor * (b - lum), 0), 255);
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    // alpha channel data[i+3] is preserved untouched
  }
}
